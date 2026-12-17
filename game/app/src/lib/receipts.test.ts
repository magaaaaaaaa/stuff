import { describe, expect, it } from "vitest";
import { signOpen, signReceipt, verifyOpen, verifyReceipt, type Receipt } from "./receipts";

process.env.RECEIPT_SECRET = "test-secret";
const r: Receipt = { day: 3, runId: "run-1", deviceId: "dev-1", q: 2, answerId: 17, points: 60 };

describe("receipts", () => {
  it("round-trips, including a null answer", () => {
    expect(verifyReceipt(signReceipt(r))).toEqual(r);
    const n = { ...r, answerId: null, points: 0 };
    expect(verifyReceipt(signReceipt(n))).toEqual(n);
  });
  it("rejects a tampered mac or body", () => {
    const t = signReceipt(r);
    expect(verifyReceipt(t.replace(/.$/, t.endsWith("x") ? "y" : "x"))).toBeNull();
    const [, mac] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ ...r, points: 100 })).toString("base64url");
    expect(verifyReceipt(`${forged}.${mac}`)).toBeNull();
  });
  it("rejects a receipt token that lacks deviceId", () => {
    expect(verifyReceipt(signReceipt({ ...r, deviceId: undefined as unknown as string }))).toBeNull();
  });
  it("returns null (never throws) on garbage", () => {
    for (const g of ["", "abc", "a.b", "a.b.c", ".", "💥.💥", "x".repeat(5000), null as unknown as string]) {
      expect(verifyReceipt(g)).toBeNull();
      expect(verifyOpen(g)).toBeNull();
    }
  });
  it("round-trips open tokens and keeps kinds separate", () => {
    const o = { day: 1, runId: "r", deviceId: "d", q: 0, deadline: 1234567890123 };
    expect(verifyOpen(signOpen(o))).toEqual(o);
    expect(verifyReceipt(signOpen(o))).toBeNull();
    expect(verifyOpen(signReceipt(r))).toBeNull();
  });
  it("a different secret invalidates tokens", () => {
    const t = signReceipt(r);
    process.env.RECEIPT_SECRET = "other";
    expect(verifyReceipt(t)).toBeNull();
    process.env.RECEIPT_SECRET = "test-secret";
  });
  it("throws a clear error in production without a secret", () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = { s: env.RECEIPT_SECRET, n: env.NODE_ENV };
    delete env.RECEIPT_SECRET;
    env.NODE_ENV = "production";
    try {
      expect(() => signReceipt(r)).toThrow(/RECEIPT_SECRET/);
    } finally {
      env.RECEIPT_SECRET = prev.s;
      env.NODE_ENV = prev.n;
    }
  });
});
