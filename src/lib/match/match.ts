import {
  NON_ESSENTIAL,
  type Category,
  type Claim,
  type ClaimType,
  type CookieObs,
  type EvidenceRow,
  type Observation,
  type PassResult,
  type PolicyDoc,
  type RequestObs,
} from "../types";

const needsConsent = (item: { category: Category; vendor: string | null }) =>
  item.vendor !== null && NON_ESSENTIAL.includes(item.category);

interface Tracking {
  requests: RequestObs[];
  cookies: CookieObs[];
  vendors: string[];
  categories: Set<Category>;
}

/** The recognised, consent-requiring activity in one pass, with vendors ordered by request count. */
function trackingIn(pass: PassResult): Tracking {
  const requests = pass.requests.filter(needsConsent);
  const cookies = pass.cookies.filter(needsConsent);
  const counts = new Map<string, number>();
  for (const item of [...requests, ...cookies]) counts.set(item.vendor!, (counts.get(item.vendor!) ?? 0) + 1);
  const vendors = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([vendor]) => vendor);
  return { requests, cookies, vendors, categories: new Set([...requests, ...cookies].map((item) => item.category)) };
}

const claimsOf = (policy: PolicyDoc, ...types: ClaimType[]): Claim[] => policy.claims.filter((claim) => types.includes(claim.type));

/** Policy statements that could be read as announcing what was observed. */
function coveringClaims(policy: PolicyDoc, categories: Set<Category>): Claim[] {
  const types: ClaimType[] = [];
  if (categories.has("analytics") || categories.has("session-replay") || categories.has("tag-manager")) types.push("uses-analytics");
  if (categories.has("advertising") || categories.has("social")) types.push("uses-advertising");
  return claimsOf(policy, ...types);
}

const incomplete = (pass: PassResult) => (pass.error ? ` This pass may be incomplete: ${pass.error}` : "");

/**
 * Turns the observation and the policy into evidence rows using fixed rules.
 * No model is involved here: every row follows from what the browser recorded and
 * which verified statements the policy contains. Rows state what was seen, never a conclusion.
 */
export function buildRows(observation: Observation, policy: PolicyDoc): EvidenceRow[] {
  const rows: EvidenceRow[] = [];
  const noClick = observation.passes.find((pass) => pass.pass === "no-click");
  const afterRefuse = observation.passes.find((pass) => pass.pass === "after-refuse");
  const before = noClick ? trackingIn(noClick) : null;

  if (noClick && before && before.vendors.length > 0) {
    rows.push({
      id: "pre-consent-tracking",
      rule: "pre-consent-tracking",
      highStakes: true,
      vendors: before.vendors,
      observed: { pass: "no-click", requests: before.requests, cookies: before.cookies },
      against: claimsOf(policy, "no-tracking", "tracking-only-after-consent"),
      covering: coveringClaims(policy, before.categories),
      note: `These loaded before any click on the page.${incomplete(noClick)}`,
    });
  }

  if (afterRefuse?.interaction === "clicked") {
    const after = trackingIn(afterRefuse);
    if (after.vendors.length > 0) {
      rows.push({
        id: "tracking-after-refusal",
        rule: "tracking-after-refusal",
        highStakes: true,
        vendors: after.vendors,
        observed: { pass: "after-refuse", requests: after.requests, cookies: after.cookies },
        against: claimsOf(policy, "no-tracking", "tracking-only-after-consent", "can-refuse"),
        covering: coveringClaims(policy, after.categories),
        note: `These were present after I clicked "${afterRefuse.clickedLabel ?? "refuse"}" in a fresh browser.${incomplete(afterRefuse)}`,
      });
    }
  }

  const refuseMissing = afterRefuse?.interaction === "not-found";
  if (refuseMissing && (observation.bannerDetected || (before && before.vendors.length > 0))) {
    rows.push({
      id: "no-refuse-option",
      rule: "no-refuse-option",
      highStakes: true,
      vendors: [],
      observed: null,
      against: claimsOf(policy, "can-refuse"),
      covering: [],
      note: observation.bannerDetected
        ? `I found a button to accept but none to refuse on the first screen of the banner.${afterRefuse?.error ? ` ${afterRefuse.error}` : ""}`
        : "I could not find a consent banner at all. Some sites show one only to visitors in certain countries, so check this yourself.",
    });
  }

  const everSeen = new Map<string, { requests: RequestObs[]; cookies: CookieObs[] }>();
  for (const pass of observation.passes) {
    const tracking = trackingIn(pass);
    for (const vendor of tracking.vendors) {
      if (everSeen.has(vendor)) continue;
      everSeen.set(vendor, {
        requests: tracking.requests.filter((request) => request.vendor === vendor),
        cookies: tracking.cookies.filter((cookie) => cookie.vendor === vendor),
      });
    }
  }
  if (policy.mode !== "not-found") {
    const unnamed = [...everSeen.keys()].filter((vendor) => !policy.vendorsMentioned.includes(vendor));
    if (unnamed.length > 0) {
      rows.push({
        id: "vendor-not-in-policy",
        rule: "vendor-not-in-policy",
        highStakes: false,
        vendors: unnamed,
        observed: {
          pass: "after-accept",
          requests: unnamed.flatMap((vendor) => everSeen.get(vendor)!.requests),
          cookies: unnamed.flatMap((vendor) => everSeen.get(vendor)!.cookies),
        },
        against: claimsOf(policy, "no-third-party-sharing"),
        covering: [],
        note: "I searched your policy for these names and common alternatives and did not find them. They were seen in at least one of the three visits.",
      });
    }
  } else {
    rows.push({
      id: "policy-not-found",
      rule: "policy-not-found",
      highStakes: false,
      vendors: [...everSeen.keys()],
      observed: null,
      against: [],
      covering: [],
      note: "I could not find a privacy policy linked from this page, so there was nothing to compare the site against.",
    });
  }

  return rows;
}

/** Third-party hosts the tracker list does not recognise, for the founder to identify. */
export function unknownHosts(pass: PassResult): string[] {
  return [...new Set(pass.requests.filter((request) => request.vendor === null).map((request) => request.host))].sort();
}
