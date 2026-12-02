/**
 * Usage: pnpm build-cache
 * Runs the real pipeline against the two seeded demo sites and saves the results, so the
 * deployed app can show a complete run without spending any model quota.
 * Uses whichever free provider keys are in .env.local; with none, the saved run is rules-only.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { runScan } from "../src/lib/scan";
import { startStaticServer } from "../src/test/static-server";

function loadEnvLocal() {
  const file = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && match[2] && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

async function main() {
  loadEnvLocal();
  const server = await startStaticServer();
  try {
    for (const site of ["leaky", "careful"]) {
      const result = await runScan(`${server.origin}/demo/${site}/`);
      // Store site-relative addresses so the saved run does not point at a temporary local port.
      const json = JSON.stringify({ ...result, cached: true }, null, 2)
        .replaceAll(server.origin, "")
        .replaceAll("127.0.0.1", "demo-site.example");
      writeFileSync(path.resolve(process.cwd(), `src/data/cache/${site}.json`), `${json}\n`);
      const calls = result.usage.map((call) => `${call.provider} ${call.ok ? "ok" : "failed"}`).join(", ") || "no model call";
      console.log(`${site}: ${result.rows.length} rows, policy mode ${result.policy.mode}, ${result.policy.claims.length} claims (${calls})`);
    }
  } finally {
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
