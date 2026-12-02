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

const NEGATION = /\b(do not|don't|does not|doesn't|never|no longer|will not|won't|ne\b[^.]{0,40}\b(pas|jamais|aucun)|aucun|jamais)\b/i;
const TRACKING = /track|cookie|analytic|measurement|pixel|traceur|mesure d'audience|suivi/i;
const CONDITION = /\b(until|unless|only after|only once|only when|only if|once you|after you|before you|with your consent|without your consent|qu'après|après (votre|avoir)|sans votre|avec votre)\b/i;
const CONSENT = /consent|accept|agree|opt[- ]in|permission|accord/i;
const SHARING = /\b(share|sell|send|disclose|transfer|pass)\w*\b|partag|vend|transm|communiqu/i;
const OTHERS = /third[- ]part|other compan|any other company|anyone else|advertisers|\btiers\b|partenaires/i;
const REFUSE = /\b(refuse|reject|decline|opt[- ]?out|withdraw)\w*\b|refus/i;
const WE_USE = /\b(we use|we rely on|we work with|our site uses|this site uses|nous utilisons|ce site utilise)\b/i;
const ANALYTICS = /analytic|audience measurement|visitor measurement|statistics|mesure d'audience|statistiques/i;
const ADVERTISING = /advertis|retarget|remarketing|marketing (cookie|pixel)|publicit/i;

function typesOf(sentence: string): ClaimType[] {
  const types: ClaimType[] = [];
  const negated = NEGATION.test(sentence);
  const conditional = CONDITION.test(sentence) && CONSENT.test(sentence);
  if (TRACKING.test(sentence) && conditional) types.push("tracking-only-after-consent");
  else if (TRACKING.test(sentence) && negated && !SHARING.test(sentence)) types.push("no-tracking");
  if (negated && SHARING.test(sentence) && OTHERS.test(sentence)) types.push("no-third-party-sharing");
  if (REFUSE.test(sentence) && (TRACKING.test(sentence) || /banner|bandeau/i.test(sentence))) types.push("can-refuse");
  if (WE_USE.test(sentence) && !negated) {
    if (ANALYTICS.test(sentence)) types.push("uses-analytics");
    if (ADVERTISING.test(sentence)) types.push("uses-advertising");
  }
  return types;
}

/**
 * Finds statements with fixed word patterns, for runs where no model answered. It reads one sentence
 * at a time, so it misses anything phrased unusually; the interface says so wherever these are shown.
 */
export function findClaimsByRules(text: string): Claim[] {
  const claims: Claim[] = [];
  for (const match of text.matchAll(/[^.!?\n]+[.!?]*/g)) {
    const raw = match[0];
    const lead = raw.length - raw.trimStart().length;
    const sentence = raw.trim();
    if (sentence.length < 15 || sentence.length > 600) continue;
    const start = match.index + lead;
    for (const type of typesOf(sentence)) claims.push({ type, start, end: start + sentence.length });
  }
  return claims;
}

export interface ExtractedClaims {
  claims: Claim[];
  /** Statements the model returned whose words are not in the policy. */
  dropped: number;
  /** "rules-only" means no model answered and the statements come from fixed word patterns. */
  mode: "llm" | "rules-only";
}

/**
 * Asks a model for the policy's statements, then keeps only those whose quote exists in the policy.
 * Any failure (no provider, budget spent, unreadable answer) falls back to fixed word patterns, never an error.
 */
export async function extractClaims(text: string, chain: LlmChain): Promise<ExtractedClaims> {
  const passages = selectPassages(text);
  if (!passages) return { claims: findClaimsByRules(text), dropped: 0, mode: "rules-only" };

  const answer = await chain.complete("extract-policy-claims", SYSTEM, `Policy text:\n"""\n${passages}\n"""`);
  if (answer === null) return { claims: findClaimsByRules(text), dropped: 0, mode: "rules-only" };
  const parsed = ResponseSchema.safeParse(parseJson(answer));
  if (!parsed.success) return { claims: findClaimsByRules(text), dropped: 0, mode: "rules-only" };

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
