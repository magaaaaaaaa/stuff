/**
 * Failed logins across all IPs. X-Forwarded-For is client-controlled, so the per-IP limit alone can be
 * dodged by rotating it: after GLOBAL_FAILS failures in a window every login gets 429 until it ends.
 */
export const GLOBAL_FAILS = 30;
export const GLOBAL_WINDOW_MS = 10 * 60_000;

let start = 0;
let count = 0;

export function globalLoginLocked(now = Date.now()): boolean {
  if (now - start >= GLOBAL_WINDOW_MS) count = 0;
  return count >= GLOBAL_FAILS;
}

export function noteLoginFailure(now = Date.now()): void {
  if (now - start >= GLOBAL_WINDOW_MS) {
    start = now;
    count = 0;
  }
  count++;
}

/** Tests only. */
export function resetLoginLimit(): void {
  start = 0;
  count = 0;
}
