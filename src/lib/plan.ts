import { fixFor } from "./fixes";
import { PASS_LABEL } from "./labels";
import { policyTable, type Finding, type VendorState } from "./report";
import type { Call, ScanResult } from "./types";

export const CALL_LABEL: Record<Call, string> = {
  fix: "I will fix this",
  keep: "This is intended",
  ask: "I need advice",
};

export const PLAN_NOTE =
  "This plan records one automated visit to one page and what its owner decided. It does not say whether the site meets the law and it is not legal advice.";

const quote = (result: ScanResult, start: number, end: number) => `> "${result.policy.text.slice(start, end).replace(/\s+/g, " ")}"`;

/** The file the founder leaves with: what was seen, what they decided, and what to paste where. */
export function buildPlan(result: ScanResult, vendors: VendorState[], findings: Finding[], calls: Record<string, Call>, guess: string | null): string {
  const site = result.observation.finalUrl || result.observation.url;
  const out: string[] = [`# Fix plan for ${site}`, "", `Scanned ${result.observation.scannedAt.slice(0, 16).replace("T", " ")} UTC from ${result.ranFrom}.`];
  if (result.policy.url) out.push(`Policy read: ${result.policy.url}`);
  if (guess) out.push(`Before seeing the result, I guessed that ${guess} companies receive data before consent.`);
  out.push("");

  const section = (title: string, call: Call | null) => {
    const group = findings.filter((finding) => (calls[finding.id] ?? null) === call);
    if (group.length === 0) return;
    out.push(`## ${title}`, "");
    for (const finding of group) {
      out.push(`### ${finding.title}`, "", finding.detail, "");
      if (finding.against.length) out.push("My policy says:", ...finding.against.map((claim) => quote(result, claim.start, claim.end)), "");
      if (call === "fix" || call === null) {
        const fix = fixFor(finding);
        out.push(...fix.steps.map((step) => `- [ ] ${step}`), "");
        if (fix.code) out.push(`${fix.code.label}:`, "", `\`\`\`${fix.code.language}`, fix.code.body, "```", "");
      }
    }
  };
  section("To fix", "fix");
  section("Kept on purpose", "keep");
  section("To take to someone who knows", "ask");
  section("Not decided yet", null);
  if (findings.length === 0) out.push("## Nothing to fix", "", "No tool that needs consent ran before a click or after refusing, and every tool I recognised is named in the policy.", "");

  if (vendors.length) out.push("## Tools seen on the site", "", policyTable(vendors), "");

  out.push("## How this was produced", "");
  for (const pass of result.observation.passes) {
    const click = pass.interaction === "clicked" ? `, clicked "${pass.clickedLabel}"` : pass.interaction === "not-found" ? ", no button found" : "";
    out.push(`- ${PASS_LABEL[pass.pass]}${click}: ${pass.requests.length} requests to other companies, ${pass.cookies.length} cookies.${pass.error ? ` ${pass.error}` : ""}`);
  }
  if (result.policy.mode === "llm") {
    const used = result.usage.filter((call) => call.ok).map((call) => `${call.provider} ${call.model}, ${call.inputTokens + call.outputTokens} tokens`);
    out.push(`- Policy statements were picked out by a free model (${used.join("; ")}) and kept only when the words appear in the policy.`);
  } else if (result.policy.mode === "rules-only") {
    out.push("- No model was available, so policy statements were found with fixed word patterns, which can miss unusual wording.");
  }
  out.push("", PLAN_NOTE, "");
  return out.join("\n");
}
