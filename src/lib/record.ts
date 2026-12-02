import { DECISION_LABEL, PASS_LABEL, RULE_TITLE } from "./labels";
import { compareCommitment } from "./recap";
import type { Claim, Commitment, Decision, EvidenceRow, ScanResult } from "./types";

export const RECORD_DISCLAIMER =
  "This record lists observations and my own decisions. It is not legal advice and does not state that the site meets any law.";

const quote = (result: ScanResult, claim: Claim) => `> "${result.policy.text.slice(claim.start, claim.end)}"`;

function evidence(result: ScanResult, row: EvidenceRow): string[] {
  const lines: string[] = [];
  if (row.vendors.length) lines.push(`Seen: ${row.vendors.join(", ")}${row.observed ? ` (${PASS_LABEL[row.observed.pass].toLowerCase()})` : ""}.`);
  lines.push(row.note);
  if (row.against.length) lines.push("", "Policy statements this cuts against:", ...row.against.map((claim) => quote(result, claim)));
  if (row.covering.length) lines.push("", "Policy statements that could cover it:", ...row.covering.map((claim) => quote(result, claim)));
  if (!row.against.length && !row.covering.length && result.policy.mode === "llm") lines.push("", "The policy says nothing I could match to this.");
  return lines;
}

/** The founder's take-away: their predictions, the evidence, what they decided and what they left unreviewed. */
export function buildRecord(result: ScanResult, commitment: Commitment, decisions: Decision[]): string {
  const out: string[] = [];
  const site = result.observation.finalUrl || result.observation.url;
  out.push(`# Mismatch record for ${site}`, "");
  out.push(`Scanned ${result.observation.scannedAt.slice(0, 16).replace("T", " ")} UTC from ${result.ranFrom}.`);
  out.push(result.policy.url ? `Policy read: ${result.policy.url}` : "No privacy policy was found.", "");

  out.push("## What I predicted and what the site did", "");
  for (const line of compareCommitment(commitment, result)) {
    out.push(`- ${line.question}`, `  - I said: ${line.youSaid}`, `  - The site: ${line.siteDid}${line.differs ? " (different from my prediction)" : ""}`);
  }
  out.push("");

  const decided = new Map(decisions.map((decision) => [decision.rowId, decision]));
  const reviewed = result.rows.filter((row) => decided.has(row.id));
  const unreviewed = result.rows.filter((row) => !decided.has(row.id));

  out.push("## Decisions", "");
  if (reviewed.length === 0) out.push("None recorded.", "");
  for (const row of reviewed) {
    const decision = decided.get(row.id)!;
    out.push(`### ${RULE_TITLE[row.rule]}`, "", ...evidence(result, row), "", `**Decision:** ${DECISION_LABEL[decision.choice]}`, `**My reason:** ${decision.reason.trim()}`, "");
  }

  out.push("## Not reviewed", "");
  if (unreviewed.length === 0) out.push("Nothing was left unreviewed.", "");
  for (const row of unreviewed) out.push(`### ${RULE_TITLE[row.rule]}`, "", ...evidence(result, row), "");

  out.push("## How this was produced", "");
  out.push("- The site was loaded three times in fresh browsers: without clicking, after clicking refuse, and after clicking accept. This is one snapshot of the landing page only.");
  if (result.policy.mode === "llm") {
    const calls = result.usage.map((call) => `${call.provider} ${call.model} (${call.ok ? `${call.inputTokens + call.outputTokens} tokens` : "failed"})`).join(", ");
    out.push(`- Policy statements were extracted by a model and kept only if their words appear in the policy: ${calls}.`);
    if (result.policy.droppedClaims) out.push(`- ${result.policy.droppedClaims} extracted statement(s) were discarded because they did not appear word for word in the policy.`);
  } else if (result.policy.mode === "rules-only") {
    out.push("- No model was available, so policy statements were found with fixed word patterns, which can miss statements phrased unusually. Tool names were searched for in the policy text.");
  }
  if (result.cached) out.push("- This result was loaded from a saved run.");
  for (const pass of result.observation.passes) if (pass.error) out.push(`- ${PASS_LABEL[pass.pass]}: ${pass.error}`);
  out.push("", RECORD_DISCLAIMER, "");
  return out.join("\n");
}
