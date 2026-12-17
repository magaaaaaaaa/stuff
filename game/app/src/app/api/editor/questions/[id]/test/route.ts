import { z } from "zod";
import { badRequest, isResponse, json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { questionId, readBody, sidecarSafe } from "@/server/editor/http";
import { answerInput, getQuestion, testGuess } from "@/server/editor/questions";

const body = z.object({ guess: z.string().max(500), answers: z.array(answerInput).max(2000).optional() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const id = await questionId(ctx);
  if (id === null) return badRequest();
  const b = await readBody(req, body);
  if (isResponse(b)) return b;
  if (!(await getQuestion(id))) return json(404, { error: "not_found" });
  return sidecarSafe(async () => json(200, await testGuess(id, b.guess, b.answers)));
}
