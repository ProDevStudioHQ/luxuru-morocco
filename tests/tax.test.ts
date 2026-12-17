import { describe, expect, it } from "vitest";
import { applyRules, summarise } from "@/lib/services/tax/engine";

const rule = (o: Partial<Parameters<typeof applyRules>[0][number]>) => ({
  id: "r", name: "Rule", kind: "VAT" as const, ratePercent: 20 as unknown as never, fixedAmount: null, hsCodePrefix: null, thresholdAmount: null, appliesToShipping: false, region: null, ...o,
});
const items = [{ hsCode: "940360", valueBase: 100_00, countryOfOrigin: "MA" }, { hsCode: "970110", valueBase: 50_00, countryOfOrigin: "MA" }];

describe("tax rules engine", () => {
  it("returns nothing without rules (no universal rate)", () => {
    expect(applyRules([], items, 20_00)).toEqual([]);
  });
  it("applies duty before VAT and VAT on goods + duty (+ shipping when configured)", () => {
    const lines = applyRules([
      rule({ id: "d", name: "Duty", kind: "IMPORT_DUTY", ratePercent: 10 as never, hsCodePrefix: "9403" }),
      rule({ id: "v", name: "VAT", kind: "VAT", ratePercent: 20 as never, appliesToShipping: true }),
    ], items, 20_00);
    expect(lines.find((l) => l.ruleId === "d")?.amount).toBe(10_00); // 10% of the 9403 item only
    expect(lines.find((l) => l.ruleId === "v")?.amount).toBe(36_00); // 20% of (150 + 10 + 20)
  });
  it("respects de minimis thresholds and regions", () => {
    expect(applyRules([rule({ thresholdAmount: 200_00 })], items, 0)).toEqual([]);
    expect(applyRules([rule({ region: "CA" })], items, 0, "NY")).toEqual([]);
    expect(applyRules([rule({ region: "CA" })], items, 0, "ca")).toHaveLength(1);
  });
  it("collects under DDP, estimates under DAP, discloses unknowns", () => {
    const lines = applyRules([rule({})], items, 0);
    const ddp = summarise(lines, "DDP", false, true);
    expect(ddp.taxTotal).toBe(30_00);
    expect(ddp.estimatedOnDelivery).toHaveLength(0);
    const dap = summarise(lines, "DAP", false, true);
    expect(dap.taxTotal).toBe(0);
    expect(dap.estimatedOnDelivery).toHaveLength(1);
    expect(dap.disclosure).toBe("dap");
    expect(summarise([], "DAP", false, false).disclosure).toBe("dap_unknown");
    expect(summarise([], "DDP", false, false).disclosure).toBe("ddp_unknown");
    expect(summarise(lines, "DAP", true, true).taxTotal).toBe(30_00); // domestic always collected
  });
});
