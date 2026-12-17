import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cmiHash } from "@/lib/services/payments/cmi";
import { verifyStripeSignature } from "@/lib/services/payments/stripe";

describe("CMI hash (ver3)", () => {
  it("is order-independent, ignores hash/encoding and escapes separators", () => {
    const a = cmiHash({ oid: "LM-1", amount: "10.00", clientid: "X", encoding: "UTF-8" }, "key");
    const b = cmiHash({ clientid: "X", amount: "10.00", oid: "LM-1", HASH: "whatever" }, "key");
    expect(a).toBe(b);
    expect(cmiHash({ a: "x|y" }, "k")).not.toBe(cmiHash({ a: "x", b: "y" }, "k"));
    expect(cmiHash({ oid: "LM-1" }, "key")).not.toBe(cmiHash({ oid: "LM-1" }, "other"));
  });
});

describe("Stripe webhook signature", () => {
  const secret = "whsec_test";
  const payload = JSON.stringify({ id: "evt_1" });
  const sign = (t: number, body = payload) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
  it("accepts a valid, fresh signature", () => {
    expect(verifyStripeSignature(payload, sign(Math.floor(Date.now() / 1000)), secret)).toBe(true);
  });
  it("rejects tampered payloads, stale timestamps and missing headers", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(verifyStripeSignature(payload + " ", sign(now), secret)).toBe(false);
    expect(verifyStripeSignature(payload, sign(now - 3600), secret)).toBe(false);
    expect(verifyStripeSignature(payload, null, secret)).toBe(false);
    expect(verifyStripeSignature(payload, sign(now), "other")).toBe(false);
  });
});
