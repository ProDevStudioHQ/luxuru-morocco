import { describe, expect, it } from "vitest";
import { buildPackages, chargeableWeight, priceForRate } from "@/lib/services/shipping/engine";

const item = (o: Partial<Parameters<typeof buildPackages>[0][number]> = {}) => ({
  weightKg: 10, lengthCm: 50, widthCm: 50, heightCm: 20, packagesCount: 1, quantity: 1, isFragile: false, isOversized: false, valueBase: 100_00, ...o,
}) as Parameters<typeof buildPackages>[0][number];
const rate = (o: Record<string, unknown> = {}) => ({ method: "FLAT", price: 50_00, pricePerKg: 0, minWeightKg: 0, maxWeightKg: null, freeOverSubtotal: null, ...o }) as unknown as Parameters<typeof priceForRate>[0];

describe("shipping engine", () => {
  it("splits multi-package items and flags missing weights", () => {
    const { packages, missingWeight } = buildPackages([item({ packagesCount: 2, quantity: 2, weightKg: 40 })]);
    expect(packages).toHaveLength(4);
    expect(packages[0].weightKg).toBe(20);
    expect(missingWeight).toBe(false);
    expect(buildPackages([item({ weightKg: null as never })]).missingWeight).toBe(true);
  });
  it("uses the greater of actual and volumetric weight", () => {
    expect(chargeableWeight([{ weightKg: 5, lengthCm: 100, widthCm: 100, heightCm: 20, fragile: false, valueBase: 0 }])).toBe(40);
    expect(chargeableWeight([{ weightKg: 50, lengthCm: 10, widthCm: 10, heightCm: 10, fragile: false, valueBase: 0 }])).toBe(50);
  });
  it("prices flat and weight-based rates, never guessing weight", () => {
    expect(priceForRate(rate(), 12, 0, false)).toBe(50_00);
    expect(priceForRate(rate({ method: "WEIGHT_BASED", pricePerKg: 3_00 }), 12.2, 0, false)).toBe(50_00 + 13 * 3_00);
    expect(priceForRate(rate({ method: "WEIGHT_BASED" }), 0, 0, true)).toBeNull();
    expect(priceForRate(rate({ maxWeightKg: 10 }), 12, 0, false)).toBeNull();
    expect(priceForRate(rate({ freeOverSubtotal: 1000_00 }), 12, 1500_00, false)).toBe(0);
    expect(priceForRate(rate({ method: "QUOTE_ONLY" }), 12, 0, false)).toBeNull();
  });
});
