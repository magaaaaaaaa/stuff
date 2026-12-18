import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.restoreAllMocks();
});

describe("register", () => {
  it("starts the flusher and the shutdown flush only on the nodejs runtime", async () => {
    const start = vi.fn();
    const flush = vi.fn();
    const install = vi.fn();
    vi.doMock("./server/counters", () => ({ startFlusher: start, flushCounters: flush }));
    vi.doMock("./server/shutdown", () => ({ installShutdownFlush: install }));
    const { register } = await import("./instrumentation");
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(start).not.toHaveBeenCalled();
    expect(install).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(start).toHaveBeenCalledTimes(1);
    expect(install).toHaveBeenCalledWith(flush);
  });

  it("refuses to start in production with a placeholder secret, and does not start the flusher", async () => {
    const start = vi.fn();
    vi.doMock("./server/counters", () => ({ startFlusher: start }));
    const { register } = await import("./instrumentation");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RECEIPT_SECRET", "change-me");
    vi.stubEnv("IP_SALT", "s".repeat(32));
    vi.stubEnv("EDITOR_PASSWORD", "p".repeat(32));
    vi.stubEnv("DATABASE_URL", "postgres://x");
    vi.stubEnv("LAUNCH_DATE", "2027-02-01");
    await expect(register()).rejects.toThrow(/RECEIPT_SECRET/);
    expect(start).not.toHaveBeenCalled();
  });
});
