import { describe, expect, it } from "vitest";
import { classifyCookie, classifyHost, isThirdParty } from "./classify";
import { TRACKERS } from "./list";

describe("classifyHost", () => {
  it("matches a listed host", () => {
    expect(classifyHost("www.google-analytics.com")).toEqual({
      vendor: "Google Analytics",
      category: "analytics",
    });
  });
  it("matches subdomains by suffix", () => {
    expect(classifyHost("region1.google-analytics.com")).toEqual({
      vendor: "Google Analytics",
      category: "analytics",
    });
  });
  it("does not match a host that merely ends with the same letters", () => {
    expect(classifyHost("nothotjar.com").vendor).toBeNull();
  });
  it("returns unknown for unlisted hosts", () => {
    expect(classifyHost("example.org")).toEqual({ vendor: null, category: "unknown" });
  });
});

describe("classifyCookie", () => {
  it("recognises Google Analytics cookies", () => {
    expect(classifyCookie("_ga_ABC123", "example.com").vendor).toBe("Google Analytics");
  });
  it("recognises the Meta pixel cookie", () => {
    expect(classifyCookie("_fbp", ".example.com").category).toBe("advertising");
  });
  it("falls back to the cookie's domain", () => {
    expect(classifyCookie("IDE", ".doubleclick.net").vendor).toBe("Google Ads");
  });
  it("returns unknown otherwise", () => {
    expect(classifyCookie("session", "example.com")).toEqual({ vendor: null, category: "unknown" });
  });
});

describe("isThirdParty", () => {
  it("treats subdomains of the same registrable domain as first party", () => {
    expect(isThirdParty("cdn.shop.co.uk", "www.shop.co.uk")).toBe(false);
    expect(isThirdParty("cdn.a.com", "www.a.com")).toBe(false);
  });
  it("treats other domains as third party", () => {
    expect(isThirdParty("connect.facebook.net", "shop.com")).toBe(true);
    expect(isThirdParty("other.co.uk", "shop.co.uk")).toBe(true);
  });
});

describe("TRACKERS", () => {
  it("lists at least 40 vendors with unique names", () => {
    expect(TRACKERS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TRACKERS.map((t) => t.vendor)).size).toBe(TRACKERS.length);
  });
});
