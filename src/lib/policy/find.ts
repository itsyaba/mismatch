import type { Page } from "playwright-core";

const PRIVACY = /privacy|confidentialit|donn[ée]es personnelles|data protection|protection des donn[ée]es/i;
const COOKIE = /cookie policy|cookies policy|politique de cookies|politique cookies|gestion des cookies/i;
const FALLBACK_PATHS = ["/privacy", "/privacy-policy", "/politique-de-confidentialite", "/confidentialite"];
const MAX_POLICY_CHARS = 60000;

/** Finds the site's privacy policy link, preferring a privacy policy over a cookie policy. */
export async function findPolicyUrl(page: Page): Promise<string | null> {
  const links = await page.evaluate(() =>
    [...document.querySelectorAll("a[href]")].map((a) => ({
      href: (a as HTMLAnchorElement).href,
      text: ((a as HTMLElement).innerText || a.textContent || "").replace(/\s+/g, " ").trim(),
    })),
  );
  const usable = links.filter((link) => /^https?:/.test(link.href));
  const pick = (pattern: RegExp) =>
    usable.find((link) => pattern.test(link.text)) ?? usable.find((link) => pattern.test(decodeURIComponent(link.href)));
  const linked = pick(PRIVACY) ?? pick(COOKIE);
  if (linked) return linked.href.split("#")[0];

  const origin = new URL(page.url()).origin;
  for (const path of FALLBACK_PATHS) {
    const response = await page.request.get(origin + path, { timeout: 5000, maxRedirects: 3 }).catch(() => null);
    if (response?.ok() && /text\/html/.test(response.headers()["content-type"] ?? "")) return origin + path;
  }
  return null;
}

/** The policy page's visible text with whitespace collapsed, so offsets stay stable. */
export async function fetchPolicyText(page: Page, policyUrl: string): Promise<string> {
  await page.goto(policyUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForLoadState("load", { timeout: 5000 }).catch(() => undefined);
  const text = await page.evaluate(() => document.body?.innerText ?? "");
  // Line breaks are kept so a heading is never read as the start of the sentence under it.
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n[ \n]*/g, "\n")
    .trim()
    .slice(0, MAX_POLICY_CHARS);
}
