import { currentDay, json } from "@/server/api";
import { editorGuard } from "@/server/editor/auth";
import { getCalendar } from "@/server/editor/calendar";

export async function GET(req: Request): Promise<Response> {
  const denied = editorGuard(req);
  if (denied) return denied;
  return json(200, await getCalendar(currentDay()));
}
