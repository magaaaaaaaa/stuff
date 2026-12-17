import { getDb } from "@/db/client";
import { suggestions } from "@/db/schema";
import { allowWrite, isResponse, json, parseBody, rateLimited, suggestBody } from "@/server/api";

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, suggestBody);
  if (isResponse(b)) return b;
  if (!allowWrite(req, "suggest")) return rateLimited();
  await getDb().insert(suggestions).values({ text: b.text });
  return json(200, { ok: true });
}
