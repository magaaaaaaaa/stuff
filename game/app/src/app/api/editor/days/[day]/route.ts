import { z } from "zod";
import { badRequest, currentDay, isResponse, json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { setDay } from "@/server/editor/calendar";
import { readBody } from "@/server/editor/http";

const body = z.object({ versionIds: z.array(z.number().int().positive()).length(7) });

/** Sets the 7 slots of a day: 409 for today and the past (practice, day 0, excepted), 400 for unusable versions. */
export async function PUT(req: Request, ctx: { params: Promise<{ day: string }> }): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const raw = (await ctx.params).day;
  const day = /^\d{1,7}$/.test(raw) ? Number(raw) : null;
  if (day === null) return badRequest();
  const b = await readBody(req, body);
  if (isResponse(b)) return b;
  const r = await setDay(day, b.versionIds, currentDay());
  if (r.ok) return json(200, { ok: true });
  return r.reason === "past" ? json(409, { error: "day_closed" }) : badRequest();
}
