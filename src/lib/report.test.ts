import { describe, expect, it } from "vitest";
import careful from "@/data/cache/careful.json";
import leaky from "@/data/cache/leaky.json";
import { fixFor, gateSnippet } from "./fixes";
import { buildPlan } from "./plan";
import { buildFindings, buildVendors, headline, policyTable } from "./report";
import type { ScanResult } from "./types";

const LEAKY = leaky as unknown as ScanResult;
const CAREFUL = careful as unknown as ScanResult;

describe("buildVendors", () => {
  const vendors = buildVendors(LEAKY);
  it("records when each tool was seen", () => {
    const pixel = vendors.find((vendor) => vendor.vendor === "Meta Pixel")!;
    expect(pixel.seen).toEqual({ "no-click": true, "after-refuse": true, "after-accept": true });
    expect(pixel.needsConsent).toBe(true);
    expect(pixel.named).toBe(false);
    expect(pixel.scripts[0]).toContain("connect.facebook.net");
  });
  it("knows which tools the policy names", () => {
    expect(vendors.find((vendor) => vendor.vendor === "Google Analytics")!.named).toBe(true);
  });
  it("shows the careful site loading its tool only after accept", () => {
    const plausible = buildVendors(CAREFUL).find((vendor) => vendor.vendor === "Plausible")!;
    expect(plausible.seen).toEqual({ "no-click": false, "after-refuse": false, "after-accept": true });
  });
});

describe("headline and findings", () => {
  it("counts the companies reached before consent", () => {
    expect(headline(LEAKY, buildVendors(LEAKY))).toEqual({ count: 4, text: "companies hear about your visitors before they say yes." });
    expect(headline(CAREFUL, buildVendors(CAREFUL)).count).toBe(0);
  });
  it("states each finding in one plain sentence", () => {
    const findings = buildFindings(LEAKY, buildVendors(LEAKY));
    expect(findings.map((finding) => finding.title)).toEqual([
      "4 tools start before your visitor clicks anything.",
      'Clicking "Refuse all" changes nothing.',
      "Your policy never mentions Meta Pixel, Google Tag Manager, Hotjar and LinkedIn Insight.",
    ]);
    expect(buildFindings(CAREFUL, buildVendors(CAREFUL))).toEqual([]);
  });
});

describe("fixes and plan", () => {
  const vendors = buildVendors(LEAKY);
  const findings = buildFindings(LEAKY, vendors);
  it("writes a snippet from the scripts that were really seen", () => {
    const snippet = gateSnippet(findings[0].vendors);
    expect(snippet).toContain('data-src="https://connect.facebook.net/en_US/fbevents.js"');
    expect(snippet).toContain("runConsented()");
    expect(fixFor(findings[2]).code!.body).toContain("- Hotjar: recording how visitors use the site");
  });
  it("lists every tool in the policy table", () => {
    expect(policyTable(vendors).split("\n")).toHaveLength(2 + vendors.length);
  });
  it("sorts findings by what the founder decided and never gives a ruling", () => {
    const plan = buildPlan(LEAKY, vendors, findings, { "pre-consent-tracking": "fix", "vendor-not-in-policy": "ask" }, "0");
    expect(plan.indexOf("## To fix")).toBeLessThan(plan.indexOf("## To take to someone who knows"));
    expect(plan).toContain("## Not decided yet");
    expect(plan).toContain('> "We do not use any tracking technologies until you give your consent."');
    expect(plan).toContain("I guessed that 0 companies");
    expect(plan).not.toMatch(/compliant|violation|illegal/i);
  });
});
