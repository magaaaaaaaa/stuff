import { z } from "zod";
import { json, isResponse } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { readBody } from "@/server/editor/http";
import { importDrafts } from "@/server/editor/import";

export async function POST(req: Request): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const b = await readBody(req, z.object({ draft: z.unknown() }));
  if (isResponse(b)) return b;
  return json(200, await importDrafts(b.draft));
}
