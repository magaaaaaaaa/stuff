export type ApiResult<T> = { status: number; body: T | null };

/** A client error that retrying the same request cannot fix (429 is the exception: it clears with time). */
export const isPermanentError = (status: number): boolean => status >= 400 && status < 500 && status !== 429;

/** POST JSON. Never throws: a network failure is status 0, an unreadable body is null. */
export async function postJson<T>(path: string, payload: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    return { status: res.status, body: (await res.json().catch(() => null)) as T | null };
  } catch {
    return { status: 0, body: null };
  }
}

/** GET JSON. Never throws: a network failure is status 0, an unreadable body is null. */
export async function getJson<T>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { cache: "no-store" });
    return { status: res.status, body: (await res.json().catch(() => null)) as T | null };
  } catch {
    return { status: 0, body: null };
  }
}

export type DayInfo = { day: number; resetAt: number; offset: number; url?: string };

/**
 * GET /api/day with a clock-skew estimate: offset = server time - client time, taken at the midpoint of the
 * request. Server instants (deadlines, resetAt) minus offset are the matching local instants.
 */
export async function fetchDay(): Promise<DayInfo | null> {
  try {
    const t0 = Date.now();
    const res = await fetch("/api/day", { cache: "no-store" });
    const t1 = Date.now();
    if (!res.ok) return null;
    const b = (await res.json()) as { day: number; resetAt: number; now: number; url?: unknown };
    if (typeof b.day !== "number" || typeof b.resetAt !== "number" || typeof b.now !== "number") return null;
    return {
      day: b.day,
      resetAt: b.resetAt,
      offset: b.now - (t0 + t1) / 2,
      ...(typeof b.url === "string" && b.url ? { url: b.url } : {}),
    };
  } catch {
    return null;
  }
}
