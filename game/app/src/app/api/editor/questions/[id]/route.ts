import { badRequest, isResponse, json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { questionId, readBody } from "@/server/editor/http";
import { getQuestion, questionInput, saveQuestion } from "@/server/editor/questions";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const id = await questionId(ctx);
  if (id === null) return badRequest();
  const q = await getQuestion(id);
  return q ? json(200, q) : json(404, { error: "not_found" });
}

/** Saves the editor's whole form; an approved question gets a new unapproved version (copy-on-write). */
export async function PUT(req: Request, ctx: Ctx): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const id = await questionId(ctx);
  if (id === null) return badRequest();
  const b = await readBody(req, questionInput);
  if (isResponse(b)) return b;
  if (!(await saveQuestion(id, b))) return json(404, { error: "not_found" });
  return json(200, await getQuestion(id));
}
