import { badRequest, isResponse, json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { readBody, questionId } from "@/server/editor/http";
import { handleInbox, inboxAction } from "@/server/editor/inbox";

/** Acts on one report (or suggestion): add as an answer, add as an alias, or dismiss. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const id = await questionId(ctx); // the same positive-integer `[id]` parsing
  if (id === null) return badRequest();
  const b = await readBody(req, inboxAction);
  if (isResponse(b)) return b;
  const r = await handleInbox(id, b);
  if (r.ok) return json(200, { ok: true });
  return r.status === 404 ? json(404, { error: "not_found" }) : r.status === 409 ? json(409, { error: "already_handled" }) : badRequest();
}
