import type { Browser, BrowserContext, Page } from "playwright-core";
import { classifyCookie, classifyHost, isThirdParty } from "../trackers/classify";
import type { CookieObs, Observation, PassName, PassResult, RequestObs } from "../types";
import { findConsentButton, type ConsentIntent } from "./banner";
import { launchBrowser } from "./browser";

export interface ObserveOptions {
  /** Hard cap per pass. */
  passTimeoutMs?: number;
  /** Quiet time after load and after a click, to let late scripts fire. */
  settleMs?: number;
  /** How long to keep looking for a banner that appears late. */
  bannerWaitMs?: number;
  /** Reuse an open browser instead of launching one. */
  browser?: Browser;
  /** Test hook: runs on each fresh context before navigation. */
  onContext?: (context: BrowserContext) => Promise<void>;
}

const PASSES: { pass: PassName; intent: ConsentIntent | null }[] = [
  { pass: "no-click", intent: null },
  { pass: "after-refuse", intent: "refuse" },
  { pass: "after-accept", intent: "accept" },
];

const MAX_REQUESTS = 300;
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Page titles of the common "are you a robot" interstitials. */
const BOT_WALL = /^(just a moment|attention required|access denied|un instant|verifying you are human)/i;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function waitForButton(page: Page, intent: ConsentIntent, waitMs: number) {
  const deadline = Date.now() + waitMs;
  for (;;) {
    const button = await findConsentButton(page, intent);
    if (button || Date.now() >= deadline) return button;
    await sleep(400);
  }
}

interface RawRequest {
  url: string;
  resourceType: string;
  atMs: number;
}

async function runPass(
  browser: Browser,
  url: string,
  pass: PassName,
  intent: ConsentIntent | null,
  opts: Required<Pick<ObserveOptions, "passTimeoutMs" | "settleMs" | "bannerWaitMs">> & ObserveOptions,
): Promise<{ result: PassResult; finalUrl: string }> {
  const context = await browser.newContext({
    userAgent: USER_AGENT,
    locale: "en-GB",
    viewport: { width: 1280, height: 800 },
  });
  const raw: RawRequest[] = [];
  let interaction: PassResult["interaction"] = intent ? "not-found" : "none";
  let clickedLabel: string | undefined;
  let error: string | undefined;
  let finalUrl = url;
  const startedAt = Date.now();
  const deadline = startedAt + opts.passTimeoutMs;
  const remaining = () => Math.max(0, deadline - Date.now());

  try {
    if (opts.onContext) await opts.onContext(context);
    const page = await context.newPage();
    page.on("request", (request) => {
      raw.push({ url: request.url(), resourceType: request.resourceType(), atMs: Date.now() - startedAt });
    });

    // "load" never fires on some ad-heavy pages, so wait for the document, then give the rest a bounded chance.
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: Math.max(1, Math.min(15000, remaining())) });
    } catch (cause) {
      if (page.url() === "about:blank") throw cause;
      error = "The page was still loading when the time limit was reached, so this pass may be incomplete.";
    }
    finalUrl = page.url();
    const title = await page.title().catch(() => "");
    if (BOT_WALL.test(title)) {
      throw new Error("the site showed an automated-visitor check instead of the page, so nothing could be observed");
    }
    await page.waitForLoadState("load", { timeout: Math.max(1, Math.min(6000, remaining())) }).catch(() => undefined);
    await sleep(Math.min(opts.settleMs, remaining()));

    if (intent) {
      const button = await waitForButton(page, intent, Math.min(opts.bannerWaitMs, remaining()));
      if (button) {
        clickedLabel = button.label;
        try {
          await button.handle.click({ timeout: 2500 });
          interaction = "clicked";
        } catch {
          // Something overlaps the button; fire the click from inside the page instead.
          try {
            await button.handle.evaluate((el) => (el as HTMLElement).click());
            interaction = "clicked";
          } catch {
            error = `I found a button labelled "${button.label}" but could not click it.`;
          }
        }
        if (interaction === "clicked") await sleep(Math.min(opts.settleMs, Math.max(remaining(), 1500)));
      }
    }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message.split("\n")[0] : String(cause);
    error = `This pass did not finish: ${message}`;
  }

  let siteHost: string;
  try {
    siteHost = new URL(finalUrl).hostname;
  } catch {
    siteHost = "";
  }

  const seen = new Set<string>();
  const requests: RequestObs[] = [];
  for (const entry of raw) {
    let parsed: URL;
    try {
      parsed = new URL(entry.url);
    } catch {
      continue;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
    if (!isThirdParty(parsed.hostname, siteHost)) continue;
    const key = parsed.hostname + parsed.pathname;
    if (seen.has(key)) continue;
    seen.add(key);
    requests.push({
      url: entry.url.length > 300 ? `${entry.url.slice(0, 300)}…` : entry.url,
      host: parsed.hostname,
      resourceType: entry.resourceType,
      atMs: entry.atMs,
      thirdParty: true,
      ...classifyHost(parsed.hostname),
    });
    if (requests.length >= MAX_REQUESTS) break;
  }

  const cookies: CookieObs[] = (await context.cookies().catch(() => [])).map((cookie) => ({
    name: cookie.name,
    domain: cookie.domain,
    thirdParty: isThirdParty(cookie.domain, siteHost),
    ...classifyCookie(cookie.name, cookie.domain),
  }));

  await context.close().catch(() => undefined);
  return { result: { pass, interaction, clickedLabel, requests, cookies, error }, finalUrl };
}

/**
 * Loads the site three times, each in a browser profile with no history:
 * without touching the banner, after clicking refuse, and after clicking accept.
 * Only third-party requests are kept; cookies are kept whoever set them.
 */
export async function observeSite(url: string, options: ObserveOptions = {}): Promise<Observation> {
  const opts = { passTimeoutMs: 25000, settleMs: 3000, bannerWaitMs: 4000, ...options };
  const browser = options.browser ?? (await launchBrowser());
  try {
    const outcomes = await Promise.all(PASSES.map(({ pass, intent }) => runPass(browser, url, pass, intent, opts)));
    const passes = outcomes.map((outcome) => outcome.result);
    return {
      url,
      finalUrl: outcomes[0].finalUrl,
      scannedAt: new Date().toISOString(),
      bannerDetected: passes.some((pass) => pass.interaction === "clicked"),
      passes,
    };
  } finally {
    if (!options.browser) await browser.close().catch(() => undefined);
  }
}
