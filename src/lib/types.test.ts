import { describe, expect, it } from "vitest";
import { NON_ESSENTIAL } from "./types";

describe("NON_ESSENTIAL", () => {
  it("covers consent-requiring categories only", () => {
    expect(NON_ESSENTIAL).toContain("analytics");
    expect(NON_ESSENTIAL).not.toContain("cdn");
  });
});
