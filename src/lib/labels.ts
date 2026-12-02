import type { Belief, Category, ClaimType, DecisionChoice, PassName, RuleId, YesNoUnsure } from "./types";

export const RULE_TITLE: Record<RuleId, string> = {
  "pre-consent-tracking": "Before a visitor clicks anything",
  "tracking-after-refusal": "After a visitor refuses",
  "no-refuse-option": "Refusing in one click",
  "vendor-not-in-policy": "Tools your policy does not name",
  "policy-not-found": "Your privacy policy",
};

export const PASS_LABEL: Record<PassName, string> = {
  "no-click": "First visit, nothing clicked",
  "after-refuse": "After clicking refuse",
  "after-accept": "After clicking accept",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  analytics: "visitor measurement",
  advertising: "advertising",
  "session-replay": "session recording",
  social: "social or video embed",
  "tag-manager": "tag manager, which loads other tools",
  cdn: "content delivery",
  fonts: "fonts",
  payment: "payments",
  support: "support chat",
  unknown: "unknown purpose",
};

export const CLAIM_LABEL: Record<ClaimType, string> = {
  "no-tracking": "Says the site does not track",
  "tracking-only-after-consent": "Says tracking starts only after consent",
  "no-third-party-sharing": "Says data is not shared with other companies",
  "uses-analytics": "Says the site measures visits",
  "uses-advertising": "Says the site uses advertising tools",
  "can-refuse": "Says visitors can refuse",
};

export const BELIEF_LABEL: Record<Belief, string> = {
  nothing: "Nothing that needs consent",
  analytics: "Visitor measurement only",
  "ads-or-more": "Advertising or more",
  "not-sure": "Not sure",
};

export const YES_NO_LABEL: Record<YesNoUnsure, string> = { yes: "Yes", no: "No", "not-sure": "Not sure" };

export const DECISION_LABEL: Record<DecisionChoice, string> = {
  remove: "Remove it from the site",
  "gate-behind-consent": "Load it only after consent",
  "change-policy": "Change the policy to match",
  "take-to-professional": "Take it to a professional",
};

export const MIN_REASON_CHARS = 10;
