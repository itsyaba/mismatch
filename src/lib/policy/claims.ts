import { z } from "zod";
import type { LlmChain } from "../llm/chain";
import type { Claim, ClaimType } from "../types";
import { locateQuote } from "./verify";

const CLAIM_TYPES = [
  "no-tracking",
  "tracking-only-after-consent",
  "no-third-party-sharing",
  "uses-analytics",
  "uses-advertising",
  "can-refuse",
] as const satisfies readonly ClaimType[];

const ResponseSchema = z.object({
  claims: z.array(z.object({ type: z.enum(CLAIM_TYPES), quote: z.string().min(1).max(600) })).max(40),
});

/** Word stems, English then French, that mark a sentence as being about tracking or consent. */
const RELEVANT =
  /consent|cookie|track|analytic|advertis|third[- ]part|shar|partner|refus|reject|opt[- ]?out|sell|measur|pixel|consentement|traceur|audience|publicit|tiers|partag|partenaire|vend/i;

/** Keeps the sentences about tracking and consent, with one sentence either side, in their original order. */
export function selectPassages(text: string, maxChars = 14000): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const keep = new Set<number>();
  sentences.forEach((sentence, index) => {
    if (!RELEVANT.test(sentence)) return;
    for (const i of [index - 1, index, index + 1]) if (i >= 0 && i < sentences.length) keep.add(i);
  });
  let out = "";
  for (const index of [...keep].sort((a, b) => a - b)) {
    if (out.length + sentences[index].length + 1 > maxChars) break;
    out += (out ? " " : "") + sentences[index];
  }
  return out;
}

const SYSTEM = `You read a website's privacy policy and list the statements it makes about tracking and consent.
The policy may be in English or French.

Return JSON only, in this shape:
{"claims":[{"type":"<type>","quote":"<words copied from the policy>"}]}

Types:
- "no-tracking": the site says it does not track visitors or uses no cookies or trackers at all.
- "tracking-only-after-consent": the site says tracking, analytics or non-essential cookies start only after the visitor consents.
- "no-third-party-sharing": the site says it does not share, send or sell visitor data to other companies.
- "uses-analytics": the site says it uses analytics or audience measurement.
- "uses-advertising": the site says it uses advertising, marketing or retargeting cookies or pixels.
- "can-refuse": the site says the visitor can refuse or reject non-essential cookies.

Rules:
- "quote" must be copied character for character from the policy: one sentence or part of one. Never reword, translate, shorten with "..." or join separate sentences.
- One statement can appear under more than one type.
- If the policy says nothing of a type, leave that type out. If you are unsure, leave it out.
- If nothing applies, return {"claims":[]}.`;

function parseJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

export interface ExtractedClaims {
  claims: Claim[];
  /** Statements the model returned whose words are not in the policy. */
  dropped: number;
  mode: "llm" | "rules-only";
}

/**
 * Asks a model for the policy's statements, then keeps only those whose quote exists in the policy.
 * Any failure (no provider, budget spent, unreadable answer) yields rules-only mode, never an error.
 */
export async function extractClaims(text: string, chain: LlmChain): Promise<ExtractedClaims> {
  const passages = selectPassages(text);
  if (!passages) return { claims: [], dropped: 0, mode: "rules-only" };

  const answer = await chain.complete("extract-policy-claims", SYSTEM, `Policy text:\n"""\n${passages}\n"""`);
  if (answer === null) return { claims: [], dropped: 0, mode: "rules-only" };
  const parsed = ResponseSchema.safeParse(parseJson(answer));
  if (!parsed.success) return { claims: [], dropped: 0, mode: "rules-only" };

  const claims: Claim[] = [];
  let dropped = 0;
  const seen = new Set<string>();
  for (const candidate of parsed.data.claims) {
    const span = locateQuote(text, candidate.quote);
    if (!span) {
      dropped++;
      continue;
    }
    const key = `${candidate.type}:${span.start}`;
    if (seen.has(key)) continue;
    seen.add(key);
    claims.push({ type: candidate.type, ...span });
  }
  claims.sort((a, b) => a.start - b.start);
  return { claims, dropped, mode: "llm" };
}
