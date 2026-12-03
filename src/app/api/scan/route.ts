import careful from "@/data/cache/careful.json";
import leaky from "@/data/cache/leaky.json";
import { assertPublicHttpUrl, GuardError } from "@/lib/guard";
import { runScan } from "@/lib/scan";
import type { ScanEvent, ScanResult } from "@/lib/types";

/** Three browser visits plus one model call; well inside the free hosting limit. */
export const maxDuration = 120;

/** Saved runs of the two sample sites, used only if the live sample scan cannot run. */
const SAVED: Record<string, ScanResult> = {
  leaky: leaky as unknown as ScanResult,
  careful: careful as unknown as ScanResult,
};

const RECENT_MS = 10 * 60 * 1000;
const recent = new Map<string, { at: number; result: ScanResult }>();

type Line = ScanEvent | { type: "result"; result: ScanResult } | { type: "error"; error: string; message: string };

const fail = (error: string, message: string, status = 400) => Response.json({ type: "error", error, message }, { status });

/**
 * Answers with one JSON object per line: progress events as the scan runs, then the result.
 * The sample sites are scanned for real, like any other address.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown; sample?: unknown } | null;
  if (!body) return fail("bad-request", "The request was not understood.");

  let target: string;
  let sample: string | null = null;
  if (typeof body.sample === "string") {
    if (!SAVED[body.sample]) return fail("unknown-sample", "There is no sample site with that name.");
    sample = body.sample;
    target = new URL(`/demo/${sample}/index.html`, request.url).toString();
  } else {
    if (typeof body.url !== "string" || !body.url.trim()) return fail("bad-request", "Enter the address of your site.");
    try {
      const raw = /^https?:\/\//i.test(body.url.trim()) ? body.url.trim() : `https://${body.url.trim()}`;
      target = (await assertPublicHttpUrl(raw)).toString();
    } catch (cause) {
      return fail("url-not-allowed", cause instanceof GuardError ? cause.message : "That address cannot be scanned.");
    }
  }

  const key = target.split("#")[0];
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (line: Line) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        } catch {
          open = false;
        }
      };
      try {
        const hit = recent.get(key);
        if (hit && Date.now() - hit.at < RECENT_MS) {
          send({ type: "result", result: { ...hit.result, cached: true } });
        } else {
          const result = await runScan(target, { onEvent: send, screenshots: true });
          recent.set(key, { at: Date.now(), result });
          send({ type: "result", result });
        }
      } catch (cause) {
        console.error("scan failed", cause);
        if (sample) send({ type: "result", result: { ...SAVED[sample], cached: true } });
        else send({ type: "error", error: "scan-failed", message: "The scan could not finish. Nothing was recorded for this site." });
      } finally {
        open = false;
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
