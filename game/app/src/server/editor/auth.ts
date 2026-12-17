import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { json } from "@/server/api";
import { secret } from "@/lib/secrets";

export const COOKIE = "editor_session";
export const SESSION_MS = 30 * 24 * 3600_000;

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Compares a typed password with EDITOR_PASSWORD. Without EDITOR_PASSWORD nothing ever matches. */
export function checkPassword(typed: string): boolean {
  const real = process.env.EDITOR_PASSWORD;
  if (!real) return false;
  return timingSafeEqual(sha(typed), sha(real));
}

/** The key depends on the password, so changing EDITOR_PASSWORD ends every session. */
function sign(expiry: string): string {
  const password = process.env.EDITOR_PASSWORD ?? "";
  return createHmac("sha256", `${secret("RECEIPT_SECRET")}:editor:${password}`).update(expiry).digest("base64url");
}

export function makeSession(nowMs = Date.now()): string {
  const expiry = String(nowMs + SESSION_MS);
  return `${expiry}.${sign(expiry)}`;
}

export function validSession(value: string | undefined, nowMs = Date.now()): boolean {
  if (!value || !process.env.EDITOR_PASSWORD) return false;
  const [expiry, mac, extra] = value.split(".");
  if (!expiry || !mac || extra !== undefined || !/^\d{1,16}$/.test(expiry)) return false;
  const want = Buffer.from(sign(expiry));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  return Number(expiry) > nowMs;
}

export function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

export function hasSession(req: Request): boolean {
  return validSession(readCookie(req.headers.get("cookie"), COOKIE));
}

/** HttpOnly, SameSite=Lax, Path=/, Secure in production. */
export function sessionCookie(value: string, maxAgeS: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeS}${secure}`;
}

/**
 * Cross-site request check for state-changing methods, on top of SameSite=Lax: a browser that sends
 * Sec-Fetch-Site must say same-origin (or none); otherwise an Origin header must match the host.
 */
export function sameSiteOk(req: Request): boolean {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin" || fetchSite === "none";
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Every /api/editor handler (login excepted) starts with this; null means the caller may proceed. */
export function editorGuard(req: Request): Response | null {
  if (!sameSiteOk(req)) return json(403, { error: "forbidden" });
  if (!hasSession(req)) return json(401, { error: "unauthorized" });
  return null;
}
