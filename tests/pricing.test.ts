import { describe, expect, it } from "vitest";
import { computeDiscount } from "@/lib/services/pricing";

describe("discounts", () => {
  it("computes percent, fixed and free shipping", () => {
    expect(computeDiscount({ type: "PERCENT", value: 10, minSubtotal: null }, 250_00)).toEqual({ amount: 25_00, freeShipping: false });
    expect(computeDiscount({ type: "FIXED", value: 300_00, minSubtotal: null }, 250_00)).toEqual({ amount: 250_00, freeShipping: false });
    expect(computeDiscount({ type: "FREE_SHIPPING", value: 0, minSubtotal: null }, 250_00)?.freeShipping).toBe(true);
  });
  it("enforces minimum subtotal", () => {
    expect(computeDiscount({ type: "PERCENT", value: 10, minSubtotal: 500_00 }, 250_00)).toBeNull();
  });
});
