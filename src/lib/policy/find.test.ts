import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright-core";
import { startStaticServer } from "../../test/static-server";
import { launchBrowser } from "../observe/browser";
import { fetchPolicyText, findPolicyUrl } from "./find";
import { findVendorMentions } from "./vendors";

let browser: Browser;
let page: Page;
let server: Awaited<ReturnType<typeof startStaticServer>>;

beforeAll(async () => {
  browser = await launchBrowser();
  const context = await browser.newContext();
  await context.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  page = await context.newPage();
  server = await startStaticServer({
    "/nolink": `<!doctype html><title>x</title><a href="/about">About us</a>`,
    "/french": `<!doctype html><title>x</title><a href="/cookies">Gestion des cookies</a> <a href="/legal/vie-privee">Politique de confidentialité</a>`,
  });
});
afterAll(async () => {
  await browser.close();
  await server.close();
});

describe("findPolicyUrl", () => {
  it("finds the policy link on the demo site", async () => {
    await page.goto(`${server.origin}/demo/leaky/`);
    expect(await findPolicyUrl(page)).toBe(`${server.origin}/demo/leaky/privacy.html`);
  });
  it("prefers a French privacy policy over a cookie page", async () => {
    await page.goto(`${server.origin}/french`);
    expect(await findPolicyUrl(page)).toBe(`${server.origin}/legal/vie-privee`);
  });
  it("returns null when there is no policy", async () => {
    await page.goto(`${server.origin}/nolink`);
    expect(await findPolicyUrl(page)).toBeNull();
  });
});

describe("fetchPolicyText", () => {
  it("returns the policy wording", async () => {
    const text = await fetchPolicyText(page, `${server.origin}/demo/leaky/privacy.html`);
    expect(text).toContain("We never share your data with third parties.");
    expect(text).not.toMatch(/\s{2,}/);
  });
});

describe("findVendorMentions", () => {
  it("finds vendors by name and alias", () => {
    const found = findVendorMentions("We use Google Analytics and the Facebook pixel.");
    expect(found).toEqual(expect.arrayContaining(["Google Analytics", "Meta Pixel"]));
  });
  it("does not match inside other words", () => {
    expect(findVendorMentions("We use metadata and a driftwood theme.")).toEqual([]);
  });
});
