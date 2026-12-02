import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl, GuardError } from "./guard";

describe("assertPublicHttpUrl", () => {
  it.each([
    "file:///etc/passwd",
    "ftp://example.com",
    "javascript:alert(1)",
    "http://localhost:3000",
    "http://127.0.0.1",
    "http://10.0.0.5",
    "http://192.168.1.1/admin",
    "http://172.16.0.1",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]:8080",
    "http://user:pass@example.com",
    "not a url",
  ])("rejects %s", async (raw) => {
    await expect(assertPublicHttpUrl(raw)).rejects.toBeInstanceOf(GuardError);
  });

  it("accepts a public address given as an IP", async () => {
    expect((await assertPublicHttpUrl("https://93.184.216.34/page")).hostname).toBe("93.184.216.34");
  });

  it("allows local addresses only when asked", async () => {
    expect((await assertPublicHttpUrl("http://127.0.0.1:4000/demo", { allowLocal: true })).port).toBe("4000");
  });
});
