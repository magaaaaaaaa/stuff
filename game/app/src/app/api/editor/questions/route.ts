import { json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { listQuestions, type QuestionStatus } from "@/server/editor/questions";

const STATUSES: QuestionStatus[] = ["draft", "review", "approved"];

export async function GET(req: Request): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  const status = new URL(req.url).searchParams.get("status");
  const filter = STATUSES.find((s) => s === status);
  return json(200, { questions: await listQuestions(filter) });
}
