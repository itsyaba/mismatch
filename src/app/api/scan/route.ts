import careful from "@/data/cache/careful.json";
import leaky from "@/data/cache/leaky.json";
import { assertPublicHttpUrl, GuardError } from "@/lib/guard";
import { runScan } from "@/lib/scan";
import type { ScanResult } from "@/lib/types";

/** Three browser passes plus one model call; well inside the free hosting limit. */
export const maxDuration = 120;

const SAMPLES: Record<string, ScanResult> = {
  leaky: leaky as unknown as ScanResult,
  careful: careful as unknown as ScanResult,
};

const RECENT_MS = 10 * 60 * 1000;
const recent = new Map<string, { at: number; result: ScanResult }>();

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown; attested?: unknown; sample?: unknown } | null;
  if (!body) return json({ error: "bad-request", message: "The request was not understood." }, 400);

  if (typeof body.sample === "string") {
    const sample = SAMPLES[body.sample];
    return sample ? json(sample) : json({ error: "unknown-sample", message: "There is no sample site with that name." }, 400);
  }

  if (typeof body.url !== "string" || !body.url.trim()) {
    return json({ error: "bad-request", message: "Enter the address of your site." }, 400);
  }
  if (body.attested !== true) {
    return json({ error: "attestation-required", message: "Confirm that this is your site, or that its owner agreed to the scan." }, 400);
  }

  let url: URL;
  try {
    const raw = /^https?:\/\//i.test(body.url.trim()) ? body.url.trim() : `https://${body.url.trim()}`;
    url = await assertPublicHttpUrl(raw);
  } catch (cause) {
    const message = cause instanceof GuardError ? cause.message : "That address cannot be scanned.";
    return json({ error: "url-not-allowed", message }, 400);
  }

  const key = url.origin + url.pathname;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.at < RECENT_MS) return json({ ...hit.result, cached: true });

  try {
    const result = await runScan(url.toString());
    recent.set(key, { at: Date.now(), result });
    return json(result);
  } catch (cause) {
    console.error("scan failed", cause);
    return json({ error: "scan-failed", message: "The scan could not be completed. Nothing was recorded for this site." }, 500);
  }
}
