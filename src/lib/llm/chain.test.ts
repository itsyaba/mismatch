import { describe, expect, it, vi } from "vitest";
import { LlmChain } from "./chain";
import { defaultProviders, ProviderError, type Provider } from "./providers";

const fake = (name: string, behaviour: "ok" | "fail", available = true): Provider & { complete: ReturnType<typeof vi.fn> } => ({
  name,
  model: `${name}-model`,
  available: () => available,
  complete: vi.fn(async () => {
    if (behaviour === "fail") throw new ProviderError(429, "HTTP 429 rate limited");
    return { text: `${name} answered`, inputTokens: 100, outputTokens: 20 };
  }),
});

describe("LlmChain", () => {
  it("falls through to the next provider when one is rate-limited", async () => {
    const chain = new LlmChain([fake("a", "fail"), fake("b", "ok")]);
    expect(await chain.complete("extract", "sys", "user")).toBe("b answered");
    expect(chain.usage.map((u) => [u.provider, u.ok])).toEqual([
      ["a", false],
      ["b", true],
    ]);
    expect(chain.usage[0].error).toContain("429");
  });

  it("returns null when every provider fails", async () => {
    const chain = new LlmChain([fake("a", "fail"), fake("b", "fail")]);
    expect(await chain.complete("extract", "sys", "user")).toBeNull();
  });

  it("skips providers without a key and returns null when none is available", async () => {
    const off = fake("a", "ok", false);
    const chain = new LlmChain([off]);
    expect(await chain.complete("extract", "sys", "user")).toBeNull();
    expect(off.complete).not.toHaveBeenCalled();
    expect(chain.usage).toEqual([]);
  });

  it("stops after the call budget is spent", async () => {
    const provider = fake("a", "ok");
    const chain = new LlmChain([provider]);
    for (let i = 0; i < 4; i++) expect(await chain.complete("s", "sys", "user")).not.toBeNull();
    expect(await chain.complete("s", "sys", "user")).toBeNull();
    expect(provider.complete).toHaveBeenCalledTimes(4);
  });

  it("refuses a request larger than the per-request limit without calling anyone", async () => {
    const provider = fake("a", "ok");
    const chain = new LlmChain([provider]);
    expect(await chain.complete("s", "sys", "x".repeat(30000))).toBeNull();
    expect(provider.complete).not.toHaveBeenCalled();
  });

  it("stops when the token budget would be exceeded", async () => {
    const provider = fake("a", "ok");
    const chain = new LlmChain([provider], { maxCalls: 10, maxTokens: 150, maxRequestTokens: 6000 });
    expect(await chain.complete("s", "sys", "user")).not.toBeNull();
    expect(await chain.complete("s", "sys", "x".repeat(350))).toBeNull();
  });
});

describe("defaultProviders", () => {
  it("orders the free providers and enables only those with keys", () => {
    const providers = defaultProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "custom-model" });
    expect(providers.map((p) => p.name)).toEqual(["Groq", "Gemini", "Cloudflare Workers AI", "OpenRouter"]);
    expect(providers.map((p) => p.available())).toEqual([false, true, false, false]);
    expect(providers[1].model).toBe("custom-model");
  });
});
