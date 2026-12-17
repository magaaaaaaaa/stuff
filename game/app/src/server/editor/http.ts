import { z } from "zod";
import { badRequest, json } from "@/server/api";
import { SidecarError } from "@/server/sidecar";

const MAX_BODY_CHARS = 5_000_000; // draft files can be large

/** Parses a JSON body. Returns a 400 Response instead of throwing on any bad input. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S> | Response> {
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) return badRequest();
    raw = JSON.parse(text);
  } catch {
    return badRequest();
  }
  const r = schema.safeParse(raw);
  return r.success ? r.data : badRequest();
}

/** The `[id]` path segment as a positive integer, or null. */
export async function questionId(ctx: { params: Promise<{ id: string }> }): Promise<number | null> {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Runs a handler body; a sidecar failure becomes a 503 with a message, anything else propagates. */
export async function sidecarSafe(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof SidecarError) return json(503, { error: "sidecar_down", message: e.message });
    throw e;
  }
}
