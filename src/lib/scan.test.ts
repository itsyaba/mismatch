import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BrowserContext } from "playwright-core";
import { startStaticServer } from "../test/static-server";
import { LlmChain } from "./llm/chain";
import type { Provider } from "./llm/providers";
import { runScan } from "./scan";

let server: Awaited<ReturnType<typeof startStaticServer>>;

const onContext = async (context: BrowserContext) => {
  await context.route(
    (url) => url.hostname !== "127.0.0.1",
    (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
  );
};
const observe = { onContext, settleMs: 300, bannerWaitMs: 800 };

const provider = (text: string | null): Provider => ({
  name: "fake",
  model: "fake-model",
  available: () => true,
  complete: async () => {
    if (text === null) throw new Error("HTTP 429");
    return { text, inputTokens: 900, outputTokens: 80 };
  },
});

beforeAll(async () => {
  server = await startStaticServer({ "/nopolicy": `<!doctype html><title>x</title><p>Nothing here.</p>` });
});
afterAll(async () => {
  await server.close();
});

describe("runScan", () => {
  it("pairs the leaky demo site's behaviour with its policy's own words", async () => {
    const answer = JSON.stringify({
      claims: [
        { type: "tracking-only-after-consent", quote: "We do not use any tracking technologies until you give your consent." },
        { type: "no-third-party-sharing", quote: "We never share your data with third parties." },
        { type: "can-refuse", quote: "You can refuse all non-essential cookies with one click" },
        { type: "no-tracking", quote: "We track absolutely nothing, ever, at all." },
      ],
    });
    const result = await runScan(`${server.origin}/demo/leaky/`, { chain: new LlmChain([provider(answer)]), observe });

    expect(result.policy.mode).toBe("llm");
    expect(result.policy.droppedClaims).toBe(1);
    expect(result.policy.vendorsMentioned).toEqual(["Google Analytics"]);
    expect(result.rows.map((row) => row.rule)).toEqual(["pre-consent-tracking", "tracking-after-refusal", "vendor-not-in-policy"]);

    const before = result.rows[0];
    const quoted = before.against.map((c) => result.policy.text.slice(c.start, c.end));
    expect(quoted).toEqual(["We do not use any tracking technologies until you give your consent."]);
    expect(result.rows[2].vendors).toEqual(expect.arrayContaining(["Meta Pixel", "Hotjar", "Google Tag Manager"]));
    expect(result.usage).toHaveLength(1);
    expect(result.cached).toBe(false);
  });

  it("still reports observations and pattern-found statements when no model is available", async () => {
    const result = await runScan(`${server.origin}/demo/leaky/`, { chain: new LlmChain([provider(null)]), observe });
    expect(result.policy.mode).toBe("rules-only");
    expect(result.usage.every((call) => !call.ok)).toBe(true);
    expect(result.rows.map((row) => row.rule)).toContain("vendor-not-in-policy");
    const quoted = result.rows[0].against.map((claim) => result.policy.text.slice(claim.start, claim.end));
    expect(quoted).toEqual(["We do not use any tracking technologies until you give your consent."]);
  });

  it("finds nothing to report on the careful demo site", async () => {
    const result = await runScan(`${server.origin}/demo/careful/`, { chain: new LlmChain([provider('{"claims":[]}')]), observe });
    expect(result.rows).toEqual([]);
    expect(result.policy.vendorsMentioned).toContain("Plausible");
  });

  it("reports a missing policy without calling a model", async () => {
    const result = await runScan(`${server.origin}/nopolicy`, { chain: new LlmChain([provider('{"claims":[]}')]), observe });
    expect(result.policy.mode).toBe("not-found");
    expect(result.usage).toEqual([]);
  });
});
