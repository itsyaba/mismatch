/** Debug helper: pnpm tsx scripts/buttons.ts <url> — lists visible button texts per frame. */
import { launchBrowser } from "../src/lib/observe/browser";

async function main() {
  const browser = await launchBrowser();
  const page = await browser.newPage({ locale: "en-GB" });
  await page.goto(process.argv[2], { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(7000);
  for (const frame of page.frames()) {
    const texts = await frame
      .evaluate(() =>
        [...document.querySelectorAll("button, a[role='button'], [role='button']")]
          .filter((el) => el.getBoundingClientRect().width > 2)
          .map((el) => ((el as HTMLElement).innerText || "").replace(/\s+/g, " ").trim().slice(0, 50))
          .filter(Boolean)
          .slice(0, 25),
      )
      .catch(() => []);
    if (texts.length) console.log(frame.url().slice(0, 80), "\n   ", texts.join(" | "));
  }
  console.log("title:", await page.title());
  await browser.close();
}
main();
