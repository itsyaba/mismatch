import { BELIEF_LABEL, YES_NO_LABEL } from "./labels";
import { NON_ESSENTIAL, type Belief, type Commitment, type PassResult, type RuleId, type ScanResult } from "./types";

export interface RecapLine {
  key: keyof Commitment;
  question: string;
  youSaid: string;
  siteDid: string;
  differs: boolean;
}

export const QUESTIONS: Record<keyof Commitment, string> = {
  beforeClick: "Before a visitor clicks anything, what does your site load?",
  afterRefuse: "After a visitor refuses cookies, what is still running?",
  policyNamesAllTools: "Does your privacy policy name every outside tool the site uses?",
  oneClickRefuse: "Can a visitor refuse with one click on the first screen of the banner?",
};

/** Which prediction each evidence rule is set against in the "You said" column. */
export const RULE_QUESTION: Record<RuleId, keyof Commitment> = {
  "pre-consent-tracking": "beforeClick",
  "tracking-after-refusal": "afterRefuse",
  "no-refuse-option": "oneClickRefuse",
  "vendor-not-in-policy": "policyNamesAllTools",
  "policy-not-found": "policyNamesAllTools",
};

function vendorsIn(pass: PassResult): { names: string[]; level: Exclude<Belief, "not-sure"> } {
  const items = [...pass.requests, ...pass.cookies].filter((item) => item.vendor && NON_ESSENTIAL.includes(item.category));
  const names = [...new Set(items.map((item) => item.vendor!))];
  const heavy = items.some((item) => item.category === "advertising" || item.category === "social");
  return { names, level: names.length === 0 ? "nothing" : heavy ? "ads-or-more" : "analytics" };
}

const list = (names: string[]) => (names.length <= 4 ? names.join(", ") : `${names.slice(0, 4).join(", ")} and ${names.length - 4} more`);

/**
 * Sets the founder's four predictions against what the browser recorded.
 * Uses only observations and the name search, never the model's reading of the policy,
 * so the comparison is against facts. "Not sure" is never counted as a difference.
 */
export function compareCommitment(commitment: Commitment, result: ScanResult): RecapLine[] {
  const pass = (name: PassResult["pass"]) => result.observation.passes.find((p) => p.pass === name);
  const noClick = pass("no-click");
  const refuse = pass("after-refuse");
  const lines: RecapLine[] = [];

  const before = noClick ? vendorsIn(noClick) : { names: [], level: "nothing" as const };
  lines.push({
    key: "beforeClick",
    question: QUESTIONS.beforeClick,
    youSaid: BELIEF_LABEL[commitment.beforeClick],
    siteDid: before.names.length ? `${BELIEF_LABEL[before.level]}: ${list(before.names)}` : "Nothing that needs consent",
    differs: commitment.beforeClick !== "not-sure" && commitment.beforeClick !== before.level,
  });

  if (refuse?.interaction === "clicked") {
    const after = vendorsIn(refuse);
    lines.push({
      key: "afterRefuse",
      question: QUESTIONS.afterRefuse,
      youSaid: BELIEF_LABEL[commitment.afterRefuse],
      siteDid: after.names.length ? `${BELIEF_LABEL[after.level]}: ${list(after.names)}` : "Nothing that needs consent",
      differs: commitment.afterRefuse !== "not-sure" && commitment.afterRefuse !== after.level,
    });
  } else {
    lines.push({
      key: "afterRefuse",
      question: QUESTIONS.afterRefuse,
      youSaid: BELIEF_LABEL[commitment.afterRefuse],
      siteDid: "Not tested: I found no refuse button to click",
      differs: false,
    });
  }

  const unnamed = result.rows.find((row) => row.rule === "vendor-not-in-policy")?.vendors ?? [];
  const policyMissing = result.policy.mode === "not-found";
  lines.push({
    key: "policyNamesAllTools",
    question: QUESTIONS.policyNamesAllTools,
    youSaid: YES_NO_LABEL[commitment.policyNamesAllTools],
    siteDid: policyMissing ? "I found no privacy policy linked from the page" : unnamed.length ? `No: ${list(unnamed)} not named` : "Yes, every tool I recognised is named",
    differs: commitment.policyNamesAllTools !== "not-sure" && (commitment.policyNamesAllTools === "yes") !== (!policyMissing && unnamed.length === 0),
  });

  const refuseFound = refuse?.interaction === "clicked";
  const nothingToRefuse = !result.observation.bannerDetected && before.names.length === 0;
  lines.push({
    key: "oneClickRefuse",
    question: QUESTIONS.oneClickRefuse,
    youSaid: YES_NO_LABEL[commitment.oneClickRefuse],
    siteDid: refuseFound
      ? `Yes, a button labelled "${refuse?.clickedLabel}"`
      : nothingToRefuse
        ? "No banner was shown, and nothing needing consent loaded"
        : result.observation.bannerDetected
          ? "No refuse button on the first screen"
          : "No banner was shown to this visitor",
    differs: commitment.oneClickRefuse !== "not-sure" && !nothingToRefuse && (commitment.oneClickRefuse === "yes") !== refuseFound,
  });

  return lines;
}
