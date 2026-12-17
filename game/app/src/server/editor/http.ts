import { z } from "zod";
import { json, parseBody } from "@/server/api";
import { SidecarError } from "@/server/sidecar";

const MAX_BODY_CHARS = 5_000_000; // draft files can be large

/** Parses a JSON body with the larger editor limit; a bad body is a 400 Response. */
export const readBody = <S extends z.ZodType>(req: Request, schema: S) => parseBody(req, schema, MAX_BODY_CHARS);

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
