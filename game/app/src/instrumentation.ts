export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail at boot, not per request, when a production secret is missing, a placeholder or too short.
    const { assertProductionEnv } = await import("./lib/startup-check");
    assertProductionEnv();
    const { flushCounters, startFlusher } = await import("./server/counters");
    startFlusher();
    const { installShutdownFlush } = await import("./server/shutdown");
    installShutdownFlush(flushCounters);
  }
}
