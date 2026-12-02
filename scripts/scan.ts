/** Usage: pnpm scan <url> — prints what each of the three passes recorded. */
import { observeSite } from "../src/lib/observe/observe";
import { NON_ESSENTIAL } from "../src/lib/types";

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: pnpm scan <url>");
    process.exit(1);
  }
  const started = Date.now();
  const observation = await observeSite(url);
  console.log(`${observation.finalUrl}  banner: ${observation.bannerDetected ? "found" : "not found"}  ${((Date.now() - started) / 1000).toFixed(1)} s`);
  for (const pass of observation.passes) {
    const vendors = [...new Set(pass.requests.filter((r) => r.vendor && NON_ESSENTIAL.includes(r.category)).map((r) => r.vendor))];
    const unknown = new Set(pass.requests.filter((r) => !r.vendor).map((r) => r.host)).size;
    const click = pass.interaction === "clicked" ? `clicked "${pass.clickedLabel}"` : pass.interaction;
    console.log(
      `  ${pass.pass.padEnd(13)} ${click.padEnd(38)} third-party requests: ${String(pass.requests.length).padStart(3)}  cookies: ${String(pass.cookies.length).padStart(2)}  unknown hosts: ${unknown}`,
    );
    console.log(`      needs consent: ${vendors.join(", ") || "none recognised"}`);
    if (pass.error) console.log(`      ${pass.error}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
