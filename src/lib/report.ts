import { CATEGORY_LABEL } from "./labels";
import { NON_ESSENTIAL, type Category, type Claim, type PassName, type PassResult, type RuleId, type ScanResult } from "./types";

/** One outside tool and when it was seen across the three visits. */
export interface VendorState {
  vendor: string;
  category: Category;
  /** True for tools that need the visitor's agreement before they run. */
  needsConsent: boolean;
  seen: Record<PassName, boolean>;
  /** Whether the policy names this tool. Null when no policy was found. */
  named: boolean | null;
  /** Script addresses seen for this tool, for the fix snippet. */
  scripts: string[];
  hosts: string[];
  cookies: string[];
  /** Earliest moment it was requested in the first visit, in milliseconds. */
  firstAtMs: number | null;
}

export const PASS_ORDER: PassName[] = ["no-click", "after-refuse", "after-accept"];

const passOf = (result: ScanResult, name: PassName): PassResult | undefined => result.observation.passes.find((pass) => pass.pass === name);

export function buildVendors(result: ScanResult): VendorState[] {
  const map = new Map<string, VendorState>();
  const get = (vendor: string, category: Category) => {
    let state = map.get(vendor);
    if (!state) {
      state = {
        vendor,
        category,
        needsConsent: NON_ESSENTIAL.includes(category),
        seen: { "no-click": false, "after-refuse": false, "after-accept": false },
        named: result.policy.mode === "not-found" ? null : result.policy.vendorsMentioned.includes(vendor),
        scripts: [],
        hosts: [],
        cookies: [],
        firstAtMs: null,
      };
      map.set(vendor, state);
    }
    return state;
  };
  for (const pass of result.observation.passes) {
    for (const request of pass.requests) {
      if (!request.vendor) continue;
      const state = get(request.vendor, request.category);
      state.seen[pass.pass] = true;
      if (!state.hosts.includes(request.host)) state.hosts.push(request.host);
      const clean = request.url.split("?")[0];
      if (request.resourceType === "script" && !state.scripts.includes(clean)) state.scripts.push(clean);
      if (pass.pass === "no-click" && (state.firstAtMs === null || request.atMs < state.firstAtMs)) state.firstAtMs = request.atMs;
    }
    for (const cookie of pass.cookies) {
      if (!cookie.vendor) continue;
      const state = get(cookie.vendor, cookie.category);
      state.seen[pass.pass] = true;
      if (!state.cookies.includes(cookie.name)) state.cookies.push(cookie.name);
    }
  }
  return [...map.values()].sort((a, b) => Number(b.needsConsent) - Number(a.needsConsent) || a.vendor.localeCompare(b.vendor));
}

export type FindingKind = RuleId;

export interface Finding {
  id: FindingKind;
  /** One plain sentence that states what was seen. */
  title: string;
  detail: string;
  vendors: VendorState[];
  /** Policy statements this cuts against. */
  against: Claim[];
  /** Policy statements that mention this kind of tool. */
  covering: Claim[];
  pass: PassName | null;
}

const list = (names: string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const tools = (count: number): string => `${count} tool${count === 1 ? "" : "s"}`;

export function buildFindings(result: ScanResult, vendors: VendorState[]): Finding[] {
  const byName = new Map(vendors.map((vendor) => [vendor.vendor, vendor]));
  const pick = (names: string[]) => names.map((name) => byName.get(name)).filter((vendor): vendor is VendorState => Boolean(vendor));
  const refuse = passOf(result, "after-refuse");
  const before = vendors.filter((vendor) => vendor.needsConsent && vendor.seen["no-click"]).map((vendor) => vendor.vendor);

  return result.rows.map((row): Finding => {
    const base = { id: row.id, vendors: pick(row.vendors), against: row.against, covering: row.covering, pass: row.observed?.pass ?? null };
    const n = row.vendors.length;
    switch (row.rule) {
      case "pre-consent-tracking":
        return {
          ...base,
          title: `${tools(n)} ${n === 1 ? "starts" : "start"} before your visitor clicks anything.`,
          detail: `${list(row.vendors)} loaded on the first visit, with the cookie banner still unanswered.`,
        };
      case "tracking-after-refusal": {
        const same = n === before.length && row.vendors.every((name) => before.includes(name));
        return {
          ...base,
          title: same ? `Clicking "${refuse?.clickedLabel ?? "Refuse"}" changes nothing.` : `${tools(n)} ${n === 1 ? "keeps" : "keep"} running after a visitor refuses.`,
          detail: `I clicked "${refuse?.clickedLabel ?? "Refuse"}" in a fresh browser. ${list(row.vendors)} ${n === 1 ? "was" : "were"} still there afterwards.`,
        };
      }
      case "no-refuse-option":
        return {
          ...base,
          title: result.observation.bannerDetected ? "Visitors cannot refuse in one click." : "No cookie banner appeared.",
          detail: result.observation.bannerDetected
            ? "The banner has a button to accept, but I found none to refuse on its first screen."
            : "Tracking tools loaded and I found no banner asking first. Some sites show one only in certain countries, so check from yours.",
        };
      case "vendor-not-in-policy":
        return {
          ...base,
          title: `Your policy never mentions ${list(row.vendors)}.`,
          detail: `I searched the policy for ${n === 1 ? "this name" : "these names"} and the other names ${n === 1 ? "it goes" : "they go"} by. ${n === 1 ? "It is" : "They are"} on your site but not in your policy.`,
        };
      case "policy-not-found":
        return {
          ...base,
          title: "No privacy policy is linked from your page.",
          detail: "I looked for a link named privacy, confidentialité or similar and found none, so there is nothing to compare your site against.",
        };
    }
  });
}

/** The single sentence at the top of the report. */
export function headline(result: ScanResult, vendors: VendorState[]): { count: number; text: string } {
  const before = vendors.filter((vendor) => vendor.needsConsent && vendor.seen["no-click"]);
  if (before.length > 0) {
    return { count: before.length, text: `${before.length === 1 ? "company hears" : "companies hear"} about your visitors before they say yes.` };
  }
  const after = vendors.filter((vendor) => vendor.needsConsent && vendor.seen["after-refuse"]);
  if (after.length > 0) return { count: after.length, text: `${after.length === 1 ? "tool keeps" : "tools keep"} running after a visitor refuses.` };
  if (result.observation.passes.every((pass) => pass.error)) return { count: 0, text: "visits finished, so there is nothing to show." };
  return { count: 0, text: "tracking tools ran before your visitors said yes." };
}

/** Markdown table of every tool seen, ready to paste into a privacy policy. */
export function policyTable(vendors: VendorState[]): string {
  const rows = vendors.map((vendor) => {
    const when = vendor.seen["no-click"] ? "As soon as the page opens" : vendor.seen["after-refuse"] ? "Even after refusing" : "Only after you accept";
    return `| ${vendor.vendor} | ${CATEGORY_LABEL[vendor.category]} | ${vendor.cookies.join(", ") || "none seen"} | ${when} |`;
  });
  return ["| Tool | What it is for | Cookies | When it loads today |", "|---|---|---|---|", ...rows].join("\n");
}
