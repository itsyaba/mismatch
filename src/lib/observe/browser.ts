import type { Browser } from "playwright-core";

/**
 * Local runs use the Chromium that `playwright install` downloads.
 * On Vercel there is no such browser, so we use the serverless build.
 */
export async function launchBrowser(): Promise<Browser> {
  if (process.env.VERCEL) {
    const { default: serverless } = await import("@sparticuz/chromium");
    const { chromium } = await import("playwright-core");
    return chromium.launch({
      args: serverless.args,
      executablePath: await serverless.executablePath(),
      headless: true,
    });
  }
  const { chromium } = await import("playwright");
  return chromium.launch({ headless: true });
}
