import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, BrowserContext } from "playwright-core";
import { startStaticServer } from "../../test/static-server";
import { launchBrowser } from "./browser";
import { observeSite } from "./observe";

let browser: Browser;
let server: Awaited<ReturnType<typeof startStaticServer>>;

/** Answer every request that leaves the test server, so tests need no internet. */
const stubThirdParties = async (context: BrowserContext) => {
  await context.route(
    (url) => url.hostname !== "127.0.0.1",
    (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
  );
};

const fast = () => ({ browser, onContext: stubThirdParties, settleMs: 300, bannerWaitMs: 800 });
const vendors = (pass: { requests: { vendor: string | null }[] }) => pass.requests.map((r) => r.vendor);

beforeAll(async () => {
  browser = await launchBrowser();
  server = await startStaticServer({
    "/bare": `<!doctype html><title>No banner</title><script async src="https://www.googletagmanager.com/gtm.js"></script><p>Hello</p>`,
    "/slow": `<!doctype html><title>Slow</title><script src="/hang"></script><p>Hello</p>`,
  });
});
afterAll(async () => {
  await browser.close();
  await server.close();
});

describe("observeSite", () => {
  it("records trackers that load before any click and survive a refusal", async () => {
    const observation = await observeSite(`${server.origin}/demo/leaky/`, fast());
    const [noClick, afterRefuse, afterAccept] = observation.passes;

    expect(observation.bannerDetected).toBe(true);
    expect(noClick.pass).toBe("no-click");
    expect(noClick.interaction).toBe("none");
    expect(vendors(noClick)).toEqual(expect.arrayContaining(["Google Tag Manager", "Meta Pixel", "Hotjar"]));
    expect(noClick.cookies.map((c) => c.vendor)).toEqual(expect.arrayContaining(["Google Analytics", "Meta Pixel"]));

    expect(afterRefuse.interaction).toBe("clicked");
    expect(afterRefuse.clickedLabel).toBe("Refuse all");
    expect(vendors(afterRefuse)).toContain("Meta Pixel");

    expect(afterAccept.interaction).toBe("clicked");
    expect(noClick.error).toBeUndefined();
  });

  it("records nothing third-party on a site that waits for consent", async () => {
    const observation = await observeSite(`${server.origin}/demo/careful/`, fast());
    const [noClick, afterRefuse, afterAccept] = observation.passes;

    expect(noClick.requests).toEqual([]);
    expect(afterRefuse.interaction).toBe("clicked");
    expect(afterRefuse.requests).toEqual([]);
    expect(vendors(afterAccept)).toContain("Plausible");
  });

  it("reports a missing refuse button instead of an empty pass", async () => {
    const observation = await observeSite(`${server.origin}/bare`, fast());
    expect(observation.bannerDetected).toBe(false);
    expect(observation.passes[1].interaction).toBe("not-found");
    expect(observation.passes[2].interaction).toBe("not-found");
    expect(vendors(observation.passes[0])).toContain("Google Tag Manager");
  });

  it("returns with an error on a pass that never finishes loading", async () => {
    const observation = await observeSite(`${server.origin}/slow`, { ...fast(), passTimeoutMs: 2000 });
    expect(observation.passes[0].error).toMatch(/still loading|did not finish/);
    expect(observation.passes).toHaveLength(3);
  });
});
