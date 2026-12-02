import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright-core";
import { findConsentButton } from "./banner";
import { launchBrowser } from "./browser";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await launchBrowser();
  page = await browser.newPage();
});
afterAll(async () => {
  await browser.close();
});

describe("findConsentButton", () => {
  it("finds a known consent tool's buttons by id", async () => {
    await page.setContent(
      `<div><button id="onetrust-reject-all-handler">Reject All</button><button id="onetrust-accept-btn-handler">Allow</button></div>`,
    );
    expect((await findConsentButton(page, "refuse"))?.label).toBe("Reject All");
    expect((await findConsentButton(page, "accept"))?.label).toBe("Allow");
  });

  it("finds French buttons by their text", async () => {
    await page.setContent(`<div><button>Tout refuser</button><a href="#" role="button">Tout accepter</a></div>`);
    expect((await findConsentButton(page, "refuse"))?.label).toBe("Tout refuser");
    expect((await findConsentButton(page, "accept"))?.label).toBe("Tout accepter");
  });

  it("finds buttons inside an open shadow root", async () => {
    await page.setContent(`<div id="host"></div>
      <script>
        const root = document.getElementById("host").attachShadow({ mode: "open" });
        root.innerHTML = "<button>Decline</button>";
      </script>`);
    expect((await findConsentButton(page, "refuse"))?.label).toBe("Decline");
  });

  it("does not mistake ordinary buttons for consent buttons", async () => {
    await page.setContent(`<button>Book a demo</button><button>Okay, show me pricing</button><a href="/x">Rejected ideas</a>`);
    expect(await findConsentButton(page, "accept")).toBeNull();
    expect(await findConsentButton(page, "refuse")).toBeNull();
  });

  it("ignores hidden buttons", async () => {
    await page.setContent(`<button style="display:none">Reject all</button>`);
    expect(await findConsentButton(page, "refuse")).toBeNull();
  });
});
