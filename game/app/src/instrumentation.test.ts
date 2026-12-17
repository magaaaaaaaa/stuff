import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.restoreAllMocks();
});

describe("register", () => {
  it("starts the flusher only on the nodejs runtime", async () => {
    const start = vi.fn();
    vi.doMock("./server/counters", () => ({ startFlusher: start }));
    const { register } = await import("./instrumentation");
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(start).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(start).toHaveBeenCalledTimes(1);
  });
});
