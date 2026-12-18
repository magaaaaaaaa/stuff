import { brand } from "@/brand/brand";

const URGENT_MS = 5000;

type Props = { phase: "preview" | "answer"; remainingMs: number; totalMs: number };

/** Remaining time as text first (always visible), with a bar as decoration. */
export function Countdown({ phase, remainingMs, totalMs }: Props) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = phase === "answer" && remainingMs <= URGENT_MS;
  const fraction = Math.min(1, Math.max(0, remainingMs / totalMs));
  return (
    <div className="countdown" role="timer" aria-live="off" data-phase={phase} data-urgent={urgent ? "1" : undefined}>
      <p className="countdown-text" data-testid="countdown">
        {phase === "preview" ? brand.t.previewIn(seconds) : brand.t.secondsLeft(seconds)}
      </p>
      <div className="countdown-track" aria-hidden="true">
        <div className="countdown-bar" style={{ width: `${fraction * 100}%` }} />
      </div>
    </div>
  );
}
