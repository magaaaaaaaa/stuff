import { describe, expect, it } from "vitest";
import { isPermanentError } from "./api";

describe("isPermanentError", () => {
  it("is true for 4xx other than 429 (stop retrying), false for 429, 5xx and network failures", () => {
    for (const s of [400, 403, 404, 409]) expect(isPermanentError(s)).toBe(true);
    for (const s of [0, 200, 429, 500, 502, 503]) expect(isPermanentError(s)).toBe(false);
  });
});
