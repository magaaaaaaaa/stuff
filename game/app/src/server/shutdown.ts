type Proc = Pick<NodeJS.Process, "on" | "exit">;

/**
 * Writes the pending pick counts when the process is told to stop (a deploy or restart), so at most the picks of
 * the last moments are lost instead of up to 5 s of them. With `manual` (NEXT_MANUAL_SIG_HANDLE=true, which the
 * image sets) Next.js leaves signals to the app, so this exits once the flush is done; otherwise Next's own
 * handler does the exiting and this only flushes alongside it.
 */
export function installShutdownFlush(
  flush: () => Promise<void>,
  proc: Proc = process,
  manual: boolean = !!process.env.NEXT_MANUAL_SIG_HANDLE,
): void {
  let started = false;
  const handle = (code: number) => () => {
    if (started) return; // a second signal (e.g. ctrl+c sent twice) must not start a second flush
    started = true;
    flush()
      .catch((e) => console.error("counter flush on shutdown failed", e))
      .finally(() => {
        if (manual) proc.exit(code);
      });
  };
  proc.on("SIGTERM", handle(143));
  proc.on("SIGINT", handle(130));
}
