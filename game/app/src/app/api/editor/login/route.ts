import { z } from "zod";
import { clientIp, json, parseBody, isResponse } from "@/server/api";
import { ipKey, rateLimit } from "@/server/counters";
import { globalLoginLocked, noteLoginFailure } from "@/server/editor/loginLimit";
import { checkPassword, makeSession, sameSiteOk, sessionCookie, SESSION_MS } from "@/server/editor/auth";

const body = z.object({ password: z.string().max(500) });

export async function POST(req: Request): Promise<Response> {
  if (!sameSiteOk(req)) return json(403, { error: "forbidden" });
  if (globalLoginLocked()) return json(429, { error: "rate_limited" });
  if (!rateLimit(`editor-login:${ipKey(clientIp(req))}`, 10, 60_000)) return json(429, { error: "rate_limited" });
  const b = await parseBody(req, body);
  if (isResponse(b)) return b;
  if (!checkPassword(b.password)) {
    noteLoginFailure();
    return json(401, { error: "wrong_password" });
  }
  const res = json(200, { ok: true });
  res.headers.append("set-cookie", sessionCookie(makeSession(), SESSION_MS / 1000));
  return res;
}
