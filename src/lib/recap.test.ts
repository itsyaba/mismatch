import { describe, expect, it } from "vitest";
import careful from "../data/cache/careful.json";
import leaky from "../data/cache/leaky.json";
import { compareCommitment } from "./recap";
import { buildRecord, RECORD_DISCLAIMER } from "./record";
import type { Commitment, ScanResult } from "./types";

const leakyRun = leaky as unknown as ScanResult;
const carefulRun = careful as unknown as ScanResult;
const confident: Commitment = { beforeClick: "nothing", afterRefuse: "nothing", policyNamesAllTools: "yes", oneClickRefuse: "yes" };
const unsure: Commitment = { beforeClick: "not-sure", afterRefuse: "not-sure", policyNamesAllTools: "not-sure", oneClickRefuse: "not-sure" };

describe("compareCommitment", () => {
  it("shows where a confident prediction differs from the leaky site", () => {
    const lines = compareCommitment(confident, leakyRun);
    expect(lines.map((line) => line.key)).toEqual(["beforeClick", "afterRefuse", "policyNamesAllTools", "oneClickRefuse"]);
    expect(lines.map((line) => line.differs)).toEqual([true, true, true, false]);
    expect(lines[0].siteDid).toContain("Meta Pixel");
    expect(lines[2].siteDid).toContain("Hotjar");
    expect(lines[3].siteDid).toContain("Refuse all");
  });
  it("agrees with a correct prediction about the careful site", () => {
    expect(compareCommitment(confident, carefulRun).every((line) => !line.differs)).toBe(true);
  });
  it("never counts not-sure as a difference", () => {
    expect(compareCommitment(unsure, leakyRun).every((line) => !line.differs)).toBe(true);
  });
  it("does not report a refusal result when no refuse button was found", () => {
    const noRefuse: ScanResult = {
      ...leakyRun,
      observation: {
        ...leakyRun.observation,
        passes: leakyRun.observation.passes.map((pass) => (pass.pass === "after-refuse" ? { ...pass, interaction: "not-found" } : pass)),
      },
    };
    const lines = compareCommitment(confident, noRefuse);
    expect(lines[1].siteDid).toContain("Not tested");
    expect(lines[1].differs).toBe(false);
    expect(lines[3].differs).toBe(true);
  });
});

describe("buildRecord", () => {
  const record = buildRecord(leakyRun, confident, [
    { rowId: "pre-consent-tracking", choice: "gate-behind-consent", reason: "Move the three scripts behind the banner's accept handler." },
  ]);
  it("records the decision and its reason", () => {
    expect(record).toContain("**Decision:** Load it only after consent");
    expect(record).toContain("Move the three scripts behind the banner's accept handler.");
  });
  it("lists every other row as not reviewed", () => {
    const notReviewed = record.slice(record.indexOf("## Not reviewed"), record.indexOf("## How this was produced"));
    expect(notReviewed).toContain("After a visitor refuses");
    expect(notReviewed).toContain("Tools your policy does not name");
    expect(notReviewed).not.toContain("Before a visitor clicks anything");
  });
  it("ends with the disclaimer and never gives a verdict", () => {
    expect(record).toContain(RECORD_DISCLAIMER);
    expect(record.toLowerCase()).not.toContain("compliant");
    expect(record.toLowerCase()).not.toContain("violation");
  });
  it("quotes the policy word for word when statements were extracted", () => {
    const text = leakyRun.policy.text;
    const start = text.indexOf("We do not use any tracking technologies until you give your consent.");
    const withClaim: ScanResult = {
      ...leakyRun,
      policy: { ...leakyRun.policy, mode: "llm" },
      rows: leakyRun.rows.map((row) =>
        row.rule === "pre-consent-tracking" ? { ...row, against: [{ type: "tracking-only-after-consent", start, end: start + 68 }] } : row,
      ),
    };
    expect(buildRecord(withClaim, confident, [])).toContain('> "We do not use any tracking technologies until you give your consent."');
  });
});
