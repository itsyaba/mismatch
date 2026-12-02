import type { Category } from "../types";
import { TRACKERS } from "./list";

export interface Classification {
  vendor: string | null;
  category: Category;
}

const UNKNOWN: Classification = { vendor: null, category: "unknown" };

const hostMatches = (host: string, listed: string): boolean =>
  host === listed || host.endsWith(`.${listed}`);

/** Longest listed host wins, so fonts.googleapis.com beats a bare googleapis.com entry. */
export function classifyHost(host: string): Classification {
  const h = host.toLowerCase().replace(/^\./, "");
  let best: { vendor: string; category: Category; length: number } | null = null;
  for (const tracker of TRACKERS) {
    for (const listed of tracker.hosts) {
      if (hostMatches(h, listed) && (!best || listed.length > best.length)) {
        best = { vendor: tracker.vendor, category: tracker.category, length: listed.length };
      }
    }
  }
  return best ? { vendor: best.vendor, category: best.category } : UNKNOWN;
}

export function classifyCookie(name: string, domain: string): Classification {
  let best: { vendor: string; category: Category; length: number } | null = null;
  for (const tracker of TRACKERS) {
    for (const prefix of tracker.cookiePrefixes) {
      if (name.startsWith(prefix) && (!best || prefix.length > best.length)) {
        best = { vendor: tracker.vendor, category: tracker.category, length: prefix.length };
      }
    }
  }
  if (best) return { vendor: best.vendor, category: best.category };
  return classifyHost(domain);
}

const SECOND_LEVEL = new Set(["co", "com", "org", "net", "gov", "ac", "edu"]);

/** The part of a hostname a site owner registers, e.g. shop.co.uk or a.com. */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/^\./, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  const tld = labels[labels.length - 1];
  const second = labels[labels.length - 2];
  const take = tld.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
  return labels.slice(-take).join(".");
}

export function isThirdParty(host: string, siteHost: string): boolean {
  return registrableDomain(host) !== registrableDomain(siteHost);
}
