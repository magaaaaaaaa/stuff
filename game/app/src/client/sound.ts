export type Cue = "submit" | "rung" | "tick" | "gem" | "miss";
export type Note = { freq: number; startMs: number; durMs: number };

const GAIN = 0.12;

/** The notes of a cue. `i` is the rung index for "rung" (pitch rises with it). */
export function cueNotes(cue: Cue, i = 0): Note[] {
  switch (cue) {
    case "submit":
      return [{ freq: 660, startMs: 0, durMs: 60 }];
    case "rung":
      return [{ freq: 330 * Math.pow(1.26, i), startMs: 0, durMs: 140 }];
    case "tick":
      return [{ freq: 1000, startMs: 0, durMs: 40 }];
    case "gem":
      return [
        { freq: 523.25, startMs: 0, durMs: 700 },
        { freq: 659.25, startMs: 60, durMs: 700 },
        { freq: 783.99, startMs: 120, durMs: 700 },
        { freq: 1046.5, startMs: 180, durMs: 700 },
      ];
    case "miss":
      return [{ freq: 196, startMs: 0, durMs: 350 }];
  }
}

/** Peak gain per note: overlapping notes of one cue sum to at most GAIN. */
export function noteGain(cue: Cue): number {
  return GAIN / cueNotes(cue).length;
}

type Sound = { play(cue: Cue, i?: number): void; unlock(): void; close(): void };

function defaultCtx(): AudioContext | null {
  const w = typeof window === "undefined" ? undefined : (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
  const Ctor = w?.AudioContext ?? w?.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

/** A tiny synth. The context is created in `unlock()` (call it from a user gesture); `play` before that is a no-op. */
export function createSound(getCtx: () => AudioContext | null = defaultCtx): Sound {
  let ctx: AudioContext | null = null;
  return {
    unlock() {
      try {
        if (!ctx) ctx = getCtx();
        if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
      } catch {
        ctx = null;
      }
    },
    close() {
      try {
        void ctx?.close().catch(() => {});
      } catch {
        // silent
      }
      ctx = null;
    },
    play(cue, i = 0) {
      try {
        if (!ctx) return;
        const t0 = ctx.currentTime;
        for (const n of cueNotes(cue, i)) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = t0 + n.startMs / 1000;
          const end = start + n.durMs / 1000;
          osc.type = "sine";
          osc.frequency.value = n.freq;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(noteGain(cue), start + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, end);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(end + 0.02);
        }
      } catch {
        // silent
      }
    },
  };
}
