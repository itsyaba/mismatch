export type PassName = "no-click" | "after-refuse" | "after-accept";

export type Category =
  | "analytics"
  | "advertising"
  | "session-replay"
  | "social"
  | "tag-manager"
  | "cdn"
  | "fonts"
  | "payment"
  | "support"
  | "unknown";

/** Categories that need the visitor's consent before they run. */
export const NON_ESSENTIAL: Category[] = [
  "analytics",
  "advertising",
  "session-replay",
  "social",
  "tag-manager",
];

export interface RequestObs {
  url: string;
  host: string;
  resourceType: string;
  /** Milliseconds since the pass started navigating. */
  atMs: number;
  thirdParty: boolean;
  vendor: string | null;
  category: Category;
}

export interface CookieObs {
  name: string;
  domain: string;
  thirdParty: boolean;
  vendor: string | null;
  category: Category;
}

export interface PassResult {
  pass: PassName;
  interaction: "none" | "clicked" | "not-found";
  clickedLabel?: string;
  requests: RequestObs[];
  cookies: CookieObs[];
  error?: string;
  /** JPEG data URL of the page at the end of the visit. */
  shot?: string;
}

/** What the scanner reports while it works, so the interface can show the run live. */
export type ScanEvent =
  | { type: "pass-start"; pass: PassName }
  | { type: "hit"; pass: PassName; vendor: string; category: Category; host: string; atMs: number }
  | { type: "shot"; pass: PassName; image: string }
  | { type: "click"; pass: PassName; label: string }
  | { type: "no-button"; pass: PassName }
  | { type: "pass-done"; pass: PassName; error?: string }
  | { type: "policy"; status: "found" | "not-found" | "read"; url?: string; statements?: number };

export interface Observation {
  url: string;
  finalUrl: string;
  scannedAt: string;
  bannerDetected: boolean;
  passes: PassResult[];
}

export type ClaimType =
  | "no-tracking"
  | "tracking-only-after-consent"
  | "no-third-party-sharing"
  | "uses-analytics"
  | "uses-advertising"
  | "can-refuse";

/** A statement in the policy, stored as character offsets into PolicyDoc.text. */
export interface Claim {
  type: ClaimType;
  start: number;
  end: number;
}

export interface PolicyDoc {
  url: string | null;
  text: string;
  mode: "llm" | "rules-only" | "not-found";
  claims: Claim[];
  droppedClaims: number;
  vendorsMentioned: string[];
}

export type RuleId =
  | "pre-consent-tracking"
  | "tracking-after-refusal"
  | "no-refuse-option"
  | "vendor-not-in-policy"
  | "policy-not-found";

/** One row of evidence. There is at most one row per rule, so the founder rules on a handful of rows. */
export interface EvidenceRow {
  id: RuleId;
  rule: RuleId;
  highStakes: boolean;
  /** Recognised vendors involved, most requests first. */
  vendors: string[];
  observed: { pass: PassName; requests: RequestObs[]; cookies: CookieObs[] } | null;
  /** Policy statements the observation appears to contradict. */
  against: Claim[];
  /** Policy statements that could be read as covering the observation. */
  covering: Claim[];
  note: string;
}

export interface LlmCall {
  step: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  ok: boolean;
  error?: string;
}

export interface ScanResult {
  observation: Observation;
  policy: PolicyDoc;
  rows: EvidenceRow[];
  usage: LlmCall[];
  cached: boolean;
  /** Where the browser ran. Some sites show a consent banner only to visitors in certain countries. */
  ranFrom: string;
}

export type Belief = "nothing" | "analytics" | "ads-or-more" | "not-sure";
export type YesNoUnsure = "yes" | "no" | "not-sure";

export interface Commitment {
  beforeClick: Belief;
  afterRefuse: Belief;
  policyNamesAllTools: YesNoUnsure;
  oneClickRefuse: YesNoUnsure;
}

export type DecisionChoice =
  | "remove"
  | "gate-behind-consent"
  | "change-policy"
  | "take-to-professional";

export interface Decision {
  rowId: string;
  choice: DecisionChoice;
  reason: string;
}

/** What the founder decides to do about one finding. */
export type Call = "fix" | "keep" | "ask";
