import { describe, expect, it, vi } from "vitest";
import { installShutdownFlush } from "./shutdown";

function fakeProc() {
  const handlers = new Map<string, () => void>();
  return {
    handlers,
    on: vi.fn((sig: string, fn: () => void) => void handlers.set(sig, fn)),
    exit: vi.fn(),
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("installShutdownFlush", () => {
  it("flushes on SIGTERM and SIGINT, then exits with the signal code when it owns the signals", async () => {
    for (const [sig, code] of [["SIGTERM", 143], ["SIGINT", 130]] as const) {
      const proc = fakeProc();
      const flush = vi.fn().mockResolvedValue(undefined);
      installShutdownFlush(flush, proc as never, true);
      proc.handlers.get(sig)!();
      expect(flush).toHaveBeenCalledTimes(1);
      expect(proc.exit).not.toHaveBeenCalled(); // not before the flush is done
      await tick();
      expect(proc.exit).toHaveBeenCalledWith(code);
    }
  });

  it("does not exit itself when Next.js handles the signals", async () => {
    const proc = fakeProc();
    const flush = vi.fn().mockResolvedValue(undefined);
    installShutdownFlush(flush, proc as never, false);
    proc.handlers.get("SIGTERM")!();
    await tick();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(proc.exit).not.toHaveBeenCalled();
  });

  it("still exits when the flush fails, and ignores a second signal", async () => {
    const proc = fakeProc();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const flush = vi.fn().mockRejectedValue(new Error("db down"));
    installShutdownFlush(flush, proc as never, true);
    proc.handlers.get("SIGTERM")!();
    proc.handlers.get("SIGINT")!();
    await tick();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(proc.exit).toHaveBeenCalledTimes(1);
    expect(proc.exit).toHaveBeenCalledWith(143);
  });
});
