import { editorT } from "@/brand/editor";

export type EditorResult<T> = { status: number; body: T | null };

/** Fetch JSON for the editor. Never throws; a network failure is status 0. */
export async function editorFetch<T>(path: string, method = "GET", payload?: unknown): Promise<EditorResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: payload === undefined ? undefined : { "content-type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      cache: "no-store",
    });
    // Full navigation on purpose: drops all client state of an expired session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res.status === 401 && !path.endsWith("/login")) window.location.href = "/editor/login";
    return { status: res.status, body: (await res.json().catch(() => null)) as T | null };
  } catch {
    return { status: 0, body: null };
  }
}

export function failureText(status: number, body: unknown): string {
  const e = editorT.errors;
  if (status === 0) return e.network;
  if (status === 401) return e.unauthorized;
  if (status === 403) return e.forbidden;
  if (status === 404) return e.notFound;
  if (status === 503) return (body as { message?: string } | null)?.message ?? e.sidecarDown;
  return e.badRequest;
}
