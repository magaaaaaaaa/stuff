"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { brand } from "@/brand/brand";
import { fetchDay, type DayInfo } from "@/client/api";
import { loadRun } from "@/client/runState";
import { HowToPlay } from "@/components/HowToPlay";
import { SettingsPanel } from "@/components/SettingsPanel";

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

export function Home() {
  const [info, setInfo] = useState<DayInfo | null | undefined>(undefined); // undefined = loading, null = failed
  const [now, setNow] = useState(0);
  const [played, setPlayed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const load = useCallback(async () => {
    const d = await fetchDay();
    if (d) {
      setPlayed(d.day >= 1 && loadRun(d.day)?.phase === "done");
      setNow(Date.now() + d.offset);
    }
    setInfo(d);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!info) return;
    const id = setInterval(() => setNow(Date.now() + info.offset), 500);
    return () => clearInterval(id);
  }, [info]);

  return (
    <main className="page home">
      <HowToPlay />
      <h1>{brand.name}</h1>
      {info === undefined ? <p>{brand.t.loading}</p> : null}
      {info === null ? (
        <>
          <p role="alert">{brand.t.networkError}</p>
          <button type="button" onClick={() => void load()}>{brand.t.retry}</button>
        </>
      ) : null}
      {info && info.day <= 0 ? <p data-testid="coming-soon">{brand.t.comingSoon}</p> : null}
      {info && info.day >= 1 ? (
        <>
          <p className="round-no">{brand.t.roundNumber(info.day)}</p>
          {played ? <p>{brand.t.alreadyPlayed}</p> : null}
          <p>
            <Link className="button" href="/play">{brand.t.play}</Link>
          </p>
          <p className="next-round">
            {brand.t.nextRoundIn}: <span data-testid="reset-countdown">{clock(info.resetAt - now)}</span>
          </p>
        </>
      ) : null}
      <p>
        <Link href="/practice">{brand.t.practice}</Link>
      </p>
      <p>
        <button type="button" aria-expanded={showSettings} onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? brand.t.closeSettings : brand.t.openSettings}
        </button>
      </p>
      {showSettings ? <SettingsPanel /> : null}
    </main>
  );
}
