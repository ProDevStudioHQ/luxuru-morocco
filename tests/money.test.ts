import { describe, expect, it } from "vitest";
import { convertMinor, decimalsFor, formatMoney, parseMajor, toMajorString } from "@/lib/money";

describe("money", () => {
  it("knows currency precision", () => {
    expect(decimalsFor("EUR")).toBe(2);
    expect(decimalsFor("JPY")).toBe(0);
    expect(decimalsFor("KWD")).toBe(3);
    expect(decimalsFor("EUR", 0)).toBe(0);
  });
  it("converts between currencies of different precision", () => {
    expect(convertMinor(10000, 10.8, 2, 2)).toBe(108000); // 100.00 EUR → 1080.00 MAD
    expect(convertMinor(10000, 162.5, 2, 0)).toBe(16250); // 100.00 EUR → 16250 JPY
    expect(convertMinor(16250, 1 / 162.5, 0, 2)).toBe(10000);
  });
  it("parses admin-entered amounts", () => {
    expect(parseMajor("1250.5")).toBe(125050);
    expect(parseMajor("1 250,50")).toBe(125050);
    expect(parseMajor("1,250")).toBe(125000);
    expect(parseMajor("12,5")).toBe(1250);
    expect(parseMajor("100", 0)).toBe(100);
    expect(parseMajor("-5")).toBeNull();
    expect(parseMajor("abc")).toBeNull();
  });
  it("formats", () => {
    expect(toMajorString(125050)).toBe("1250.50");
    expect(formatMoney(125050, "EUR", "en-GB")).toBe("€1,250.50");
    expect(formatMoney(16250, "JPY", "en-GB")).toBe("JP¥16,250");
  });
});
