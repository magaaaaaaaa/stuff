import { createHmac, timingSafeEqual } from "node:crypto";
import { secret } from "./secrets";

export type Receipt = { day: number; runId: string; deviceId: string; q: number; answerId: number | null; points: number };
export type OpenToken = { day: number; runId: string; deviceId: string; q: number; deadline: number };

function mac(body: string): Buffer {
  return createHmac("sha256", secret("RECEIPT_SECRET")).update(body).digest();
}

function sign(payload: object, kind: string): string {
  const body = Buffer.from(JSON.stringify({ k: kind, ...payload })).toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

function verify(token: unknown, kind: string): Record<string, unknown> | null {
  try {
    if (typeof token !== "string" || token.length > 2000) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const given = Buffer.from(sig, "base64url");
    const expected = mac(body);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const obj = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!obj || typeof obj !== "object" || obj.k !== kind) return null;
    return obj;
  } catch {
    return null;
  }
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === "string";

export function signReceipt(r: Receipt): string {
  return sign({ day: r.day, runId: r.runId, deviceId: r.deviceId, q: r.q, answerId: r.answerId, points: r.points }, "r");
}

export function verifyReceipt(t: string): Receipt | null {
  const o = verify(t, "r");
  if (!o) return null;
  if (!isInt(o.day) || !isStr(o.runId) || !isStr(o.deviceId) || !isInt(o.q) || !isInt(o.points)) return null;
  if (o.answerId !== null && !isInt(o.answerId)) return null;
  return { day: o.day, runId: o.runId, deviceId: o.deviceId, q: o.q, answerId: o.answerId as number | null, points: o.points };
}

export function signOpen(o: OpenToken): string {
  return sign({ day: o.day, runId: o.runId, deviceId: o.deviceId, q: o.q, deadline: o.deadline }, "o");
}

export function verifyOpen(t: string): OpenToken | null {
  const o = verify(t, "o");
  if (!o) return null;
  if (!isInt(o.day) || !isStr(o.runId) || !isStr(o.deviceId) || !isInt(o.q) || typeof o.deadline !== "number") return null;
  return { day: o.day, runId: o.runId, deviceId: o.deviceId, q: o.q, deadline: o.deadline };
}
