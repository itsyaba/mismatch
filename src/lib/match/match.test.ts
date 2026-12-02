import { describe, expect, it } from "vitest";
import type { Category, Claim, Observation, PassResult, PolicyDoc, RequestObs } from "../types";
import { buildRows, unknownHosts } from "./match";

const request = (vendor: string | null, category: Category, host = "x.example"): RequestObs => ({
  url: `https://${host}/s.js`,
  host,
  resourceType: "script",
  atMs: 400,
  thirdParty: true,
  vendor,
  category,
});

const pass = (name: PassResult["pass"], interaction: PassResult["interaction"], requests: RequestObs[] = [], extra: Partial<PassResult> = {}): PassResult => ({
  pass: name,
  interaction,
  clickedLabel: interaction === "clicked" ? (name === "after-refuse" ? "Refuse all" : "Accept all") : undefined,
  requests,
  cookies: [],
  ...extra,
});

const observation = (passes: PassResult[], bannerDetected = true): Observation => ({
  url: "https://site.example",
  finalUrl: "https://site.example/",
  scannedAt: "2026-12-02T00:00:00.000Z",
  bannerDetected,
  passes,
});

const claim = (type: Claim["type"], start: number): Claim => ({ type, start, end: start + 20 });
const policy = (overrides: Partial<PolicyDoc> = {}): PolicyDoc => ({
  url: "https://site.example/privacy",
  text: "policy text ".repeat(20),
  mode: "llm",
  claims: [],
  droppedClaims: 0,
  vendorsMentioned: [],
  ...overrides,
});

const meta = request("Meta Pixel", "advertising", "connect.facebook.net");
const gtm = request("Google Tag Manager", "tag-manager", "www.googletagmanager.com");
const fonts = request("Google Fonts", "fonts", "fonts.gstatic.com");

describe("buildRows", () => {
  it("reports trackers before consent and after refusal, with the statements they cut against", () => {
    const rows = buildRows(
      observation([pass("no-click", "none", [meta, gtm, gtm, fonts]), pass("after-refuse", "clicked", [meta]), pass("after-accept", "clicked", [meta, gtm])]),
      policy({
        claims: [claim("tracking-only-after-consent", 0), claim("no-third-party-sharing", 30), claim("uses-analytics", 60), claim("can-refuse", 90)],
        vendorsMentioned: ["Google Tag Manager"],
      }),
    );
    expect(rows.map((row) => row.rule)).toEqual(["pre-consent-tracking", "tracking-after-refusal", "vendor-not-in-policy"]);

    const [before, after, unnamed] = rows;
    expect(before.highStakes).toBe(true);
    expect(before.vendors).toEqual(["Google Tag Manager", "Meta Pixel"]);
    expect(before.observed?.requests).not.toContainEqual(fonts);
    expect(before.against.map((c) => c.type)).toEqual(["tracking-only-after-consent"]);
    expect(before.covering.map((c) => c.type)).toEqual(["uses-analytics"]);

    expect(after.highStakes).toBe(true);
    expect(after.vendors).toEqual(["Meta Pixel"]);
    expect(after.against.map((c) => c.type)).toEqual(["tracking-only-after-consent", "can-refuse"]);
    expect(after.note).toContain("Refuse all");

    expect(unnamed.highStakes).toBe(false);
    expect(unnamed.vendors).toEqual(["Meta Pixel"]);
    expect(unnamed.against.map((c) => c.type)).toEqual(["no-third-party-sharing"]);
  });

  it("produces no rows for a site that waits for consent and names its tools", () => {
    const plausible = request("Plausible", "analytics", "plausible.io");
    const rows = buildRows(
      observation([pass("no-click", "none"), pass("after-refuse", "clicked"), pass("after-accept", "clicked", [plausible])]),
      policy({ vendorsMentioned: ["Plausible"] }),
    );
    expect(rows).toEqual([]);
  });

  it("does not claim anything about refusal when no refuse button was found", () => {
    const rows = buildRows(
      observation([pass("no-click", "none", [meta]), pass("after-refuse", "not-found", [meta]), pass("after-accept", "clicked", [meta])]),
      policy({ vendorsMentioned: ["Meta Pixel"] }),
    );
    expect(rows.map((row) => row.rule)).toEqual(["pre-consent-tracking", "no-refuse-option"]);
    expect(rows[1].note).toContain("none to refuse");
  });

  it("flags a missing banner when trackers load, and says it may depend on location", () => {
    const rows = buildRows(
      observation([pass("no-click", "none", [meta]), pass("after-refuse", "not-found"), pass("after-accept", "not-found")], false),
      policy({ vendorsMentioned: ["Meta Pixel"] }),
    );
    expect(rows.map((row) => row.rule)).toContain("no-refuse-option");
    expect(rows.find((row) => row.rule === "no-refuse-option")!.note).toContain("certain countries");
  });

  it("says nothing about a bannerless site that loads no trackers", () => {
    const rows = buildRows(
      observation([pass("no-click", "none", [fonts]), pass("after-refuse", "not-found"), pass("after-accept", "not-found")], false),
      policy(),
    );
    expect(rows).toEqual([]);
  });

  it("reports a missing policy once and skips the naming check", () => {
    const rows = buildRows(
      observation([pass("no-click", "none"), pass("after-refuse", "clicked"), pass("after-accept", "clicked", [meta])]),
      policy({ mode: "not-found", url: null, text: "" }),
    );
    expect(rows.map((row) => row.rule)).toEqual(["policy-not-found"]);
  });

  it("carries a pass error into the note instead of hiding it", () => {
    const rows = buildRows(
      observation([pass("no-click", "none", [meta], { error: "The page was still loading." }), pass("after-refuse", "clicked"), pass("after-accept", "clicked")]),
      policy({ vendorsMentioned: ["Meta Pixel"] }),
    );
    expect(rows[0].note).toContain("may be incomplete");
  });

  it("counts recognised first-party cookies as tracking", () => {
    const noClick = pass("no-click", "none", [], {
      cookies: [{ name: "_ga", domain: "site.example", thirdParty: false, vendor: "Google Analytics", category: "analytics" }],
    });
    const rows = buildRows(observation([noClick, pass("after-refuse", "clicked"), pass("after-accept", "clicked")]), policy({ vendorsMentioned: ["Google Analytics"] }));
    expect(rows[0].vendors).toEqual(["Google Analytics"]);
  });
});

describe("unknownHosts", () => {
  it("lists unrecognised third-party hosts once each", () => {
    const p = pass("no-click", "none", [request(null, "unknown", "b.example"), request(null, "unknown", "a.example"), request(null, "unknown", "b.example"), meta]);
    expect(unknownHosts(p)).toEqual(["a.example", "b.example"]);
  });
});
