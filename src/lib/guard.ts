import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** The URL is not one this service will load. The message is safe to show to the user. */
export class GuardError extends Error {}

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v6 = address.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9") || v6.startsWith("fea") || v6.startsWith("feb");
}

/**
 * Accepts only http(s) URLs that resolve to public addresses, so the scanner cannot be
 * pointed at the server's own network. Pass allowLocal for tests and local demo sites.
 */
export async function assertPublicHttpUrl(raw: string, options: { allowLocal?: boolean } = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new GuardError("That does not look like a web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new GuardError("Only http and https addresses can be scanned.");
  if (url.username || url.password) throw new GuardError("Addresses with a username or password cannot be scanned.");
  if (options.allowLocal) return url;

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new GuardError("Private addresses cannot be scanned.");
  }
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((entry) => entry.address);
  if (addresses.length === 0) throw new GuardError("That address could not be found.");
  if (addresses.some(isPrivateAddress)) throw new GuardError("Private addresses cannot be scanned.");
  return url;
}
