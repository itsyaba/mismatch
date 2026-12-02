import type { BrowserContext } from "playwright-core";
import { defaultProviders } from "./llm/providers";
import { LlmChain } from "./llm/chain";
import { buildRows } from "./match/match";
import { launchBrowser } from "./observe/browser";
import { observeSite, type ObserveOptions } from "./observe/observe";
import { extractClaims } from "./policy/claims";
import { fetchPolicyText, findPolicyUrl } from "./policy/find";
import { findVendorMentions } from "./policy/vendors";
import type { PolicyDoc, ScanResult } from "./types";

export interface ScanDeps {
  chain?: LlmChain;
  observe?: Pick<ObserveOptions, "settleMs" | "bannerWaitMs" | "passTimeoutMs" | "onContext">;
}

const NO_POLICY: PolicyDoc = { url: null, text: "", mode: "not-found", claims: [], droppedClaims: 0, vendorsMentioned: [] };

/** Opens the landing page once more to find and read the policy. Never throws: no policy is a result. */
async function readPolicy(context: BrowserContext, url: string, chain: LlmChain): Promise<PolicyDoc> {
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForLoadState("load", { timeout: 4000 }).catch(() => undefined);
    const policyUrl = await findPolicyUrl(page);
    if (!policyUrl) return NO_POLICY;
    const text = await fetchPolicyText(page, policyUrl);
    if (text.length < 200) return NO_POLICY;
    const extracted = await extractClaims(text, chain);
    return {
      url: policyUrl,
      text,
      mode: extracted.mode,
      claims: extracted.claims,
      droppedClaims: extracted.dropped,
      vendorsMentioned: findVendorMentions(text),
    };
  } catch {
    return NO_POLICY;
  }
}

/**
 * The whole agent run: watch the site in three fresh browsers while reading its policy,
 * then pair the two with fixed rules. The model is used once, for reading the policy.
 */
export async function runScan(url: string, deps: ScanDeps = {}): Promise<ScanResult> {
  const chain = deps.chain ?? new LlmChain(defaultProviders());
  const browser = await launchBrowser();
  try {
    const policyContext = await browser.newContext({ locale: "en-GB" });
    if (deps.observe?.onContext) await deps.observe.onContext(policyContext);
    const [observation, policy] = await Promise.all([
      observeSite(url, { ...deps.observe, browser }),
      readPolicy(policyContext, url, chain),
    ]);
    return { observation, policy, rows: buildRows(observation, policy), usage: chain.usage, cached: false, ranFrom: process.env.VERCEL_REGION ?? "a local computer" };
  } finally {
    await browser.close().catch(() => undefined);
  }
}
