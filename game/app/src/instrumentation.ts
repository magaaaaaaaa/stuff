export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startFlusher } = await import("./server/counters");
    startFlusher();
  }
}
