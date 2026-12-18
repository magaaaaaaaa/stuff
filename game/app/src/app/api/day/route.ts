import { dayResetAt } from "@/lib/day";
import { brandUrl, currentDay, json, launchDate } from "@/server/api";

export function GET(): Response {
  const day = currentDay();
  return json(200, { day, resetAt: dayResetAt(day, launchDate()).getTime(), now: Date.now(), url: brandUrl() });
}
