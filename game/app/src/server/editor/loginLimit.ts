/**
 * Failed logins across all IPs: a ceiling, not the main defence (Ruling R22). Behind the proxy the per-IP limit
 * (10/min) holds, because the proxy overwrites X-Forwarded-For. This only stops a distributed guessing run:
 * after GLOBAL_FAILS failures in a window every login gets 429 until it ends. One address is held to 10 a minute
 * (100 per 10 minute window), so it cannot reach 200 alone and cannot use this to lock the editors out.
 */
export const GLOBAL_FAILS = 200;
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
