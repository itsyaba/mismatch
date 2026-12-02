import { TRACKERS } from "../trackers/list";

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Vendors the policy names, by vendor name or a known alias, matched as whole words. */
export function findVendorMentions(text: string): string[] {
  const found: string[] = [];
  for (const tracker of TRACKERS) {
    const names = [tracker.vendor, ...tracker.aliases];
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])(${names.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "iu");
    if (pattern.test(text)) found.push(tracker.vendor);
  }
  return found;
}
