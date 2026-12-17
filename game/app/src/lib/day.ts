/** Astana is a fixed UTC+5 offset (no DST); the day changes at 00:00 UTC+5. */
export const DAY_OFFSET_MS = 5 * 3600_000;
const DAY_MS = 86_400_000;

/** Launch date (YYYY-MM-DD) as the UTC ms of 00:00 Astana on that date. */
function launchStartMs(launchDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(launchDate);
  if (!m) throw new Error(`Invalid LAUNCH_DATE: ${launchDate}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(y, mo - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new Error(`Invalid LAUNCH_DATE: ${launchDate}`);
  }
  return utc - DAY_OFFSET_MS;
}

/** Day 1 is the launch date; returns <= 0 before launch. */
export function dayNumber(now: Date, launchDate: string): number {
  return Math.floor((now.getTime() - launchStartMs(launchDate)) / DAY_MS) + 1;
}

/** The instant day `day` ends, i.e. the start of the next day. */
export function dayResetAt(day: number, launchDate: string): Date {
  return new Date(launchStartMs(launchDate) + day * DAY_MS);
}
