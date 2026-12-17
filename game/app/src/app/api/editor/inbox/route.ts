import { json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { listInbox } from "@/server/editor/inbox";

export async function GET(req: Request): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  return json(200, await listInbox());
}
