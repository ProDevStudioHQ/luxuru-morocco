import { describe, expect, it } from "vitest";
import { addressRule, isCountry, normalizePhone } from "@/lib/countries";

describe("countries & addresses", () => {
  it("validates country codes", () => {
    expect(isCountry("MA")).toBe(true);
    expect(isCountry("ZZ")).toBe(false);
  });
  it("has postal rules for key markets", () => {
    const us = addressRule("US");
    expect(us.postalPattern?.test("94105")).toBe(true);
    expect(us.postalPattern?.test("ABCDE")).toBe(false);
    expect(addressRule("GB").postalPattern?.test("SW1A 1AA")).toBe(true);
  });
  it("normalises international phone numbers", () => {
    expect(normalizePhone("+212 6 12 34 56 78")).toBe("+212612345678");
    expect(normalizePhone("123")).toBeNull();
  });
});
