import { getDb } from "@/db/client";
import { ratings } from "@/db/schema";
import { allowWrite, isResponse, json, parseBody, rateBody, rateLimited } from "@/server/api";

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, rateBody);
  if (isResponse(b)) return b;
  if (!allowWrite(req, "rate")) return rateLimited();
  await getDb()
    .insert(ratings)
    .values({ day: b.day, deviceId: b.deviceId, stars: b.stars })
    .onConflictDoUpdate({ target: [ratings.day, ratings.deviceId], set: { stars: b.stars } });
  return json(200, { ok: true });
}
