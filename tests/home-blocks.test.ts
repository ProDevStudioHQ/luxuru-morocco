import { describe, expect, it } from "vitest";
import { activeBlocks, pageOrder } from "@/lib/home-blocks";
import { cleanPath } from "@/lib/services/analytics";

const now = Date.parse("2026-12-20T12:00:00Z");
const b = (x: object) => ({ id: "b-1", type: "banner", title: { en: "Hi" }, ...x });

describe("home page parts added in the dashboard", () => {
  it("respects the start and end dates", () => {
    expect(activeBlocks([b({})], now)).toHaveLength(1);
    expect(activeBlocks([b({ from: "2026-12-21T00:00:00Z" })], now)).toHaveLength(0);
    expect(activeBlocks([b({ until: "2026-12-20T12:00:00Z" })], now)).toHaveLength(0);
    expect(activeBlocks([b({ from: "2026-12-01T00:00:00Z", until: "2026-12-31T00:00:00Z" })], now)).toHaveLength(1);
  });
  it("drops unknown parts and unsafe links", () => {
    expect(activeBlocks("x", now)).toEqual([]);
    expect(activeBlocks([null, b({ type: "script" }), b({ id: "craft" })], now)).toEqual([]);
    const [x] = activeBlocks([b({ href: "javascript:alert(1)", imageUrl: "//evil.test/a.jpg", tone: "pink", count: 99 })], now);
    expect(x).toMatchObject({ href: "", imageUrl: "", tone: "gold", count: 4 });
  });
  it("keeps the hero first unless it was moved, and never loses a part", () => {
    expect(pageOrder([], ["craft", "cta"], [{ id: "b-1" }])).toEqual(["hero", "craft", "cta", "b-1"]);
    expect(pageOrder(["b-1", "hero", "gone", "cta"], ["craft", "cta"], [{ id: "b-1" }])).toEqual(["b-1", "hero", "cta", "craft"]);
  });
});

describe("visit paths", () => {
  it("never stores private parts of an address", () => {
    expect(cleanPath("/checkout/confirmation/secret")).toBe("/checkout");
    expect(cleanPath("/account/reset?token=abc")).toBe("/account");
    expect(cleanPath("/product/table?x=1")).toBe("/product/table");
    expect(cleanPath(5)).toBeNull();
    expect(cleanPath("https://x.test")).toBeNull();
  });
});
