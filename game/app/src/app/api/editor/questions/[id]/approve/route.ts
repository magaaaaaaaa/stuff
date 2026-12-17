import { z } from "zod";
import { badRequest, isResponse, json } from "@/server/api";
import { approveQuestion } from "@/server/editor/approve";
import { editorGuard } from "@/server/editor/auth";
import { questionId, readBody, sidecarSafe } from "@/server/editor/http";

const body = z.object({
  acknowledged: z.array(z.object({ probe: z.string().max(500), canonical: z.string().max(500) })).max(1000).default([]),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const id = await questionId(ctx);
  if (id === null) return badRequest();
  const b = await readBody(req, body);
  if (isResponse(b)) return b;
  return sidecarSafe(async () => {
    const r = await approveQuestion(id, { acknowledged: b.acknowledged });
    return json(r.ok ? 200 : 422, r);
  });
}
