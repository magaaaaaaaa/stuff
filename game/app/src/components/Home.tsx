"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { brand } from "@/brand/brand";
import { fetchDay, type DayInfo } from "@/client/api";
import { clock } from "@/client/clock";
import { logbook, type Logbook as LogbookData } from "@/client/history";
import { loadRun } from "@/client/runState";
import { HowToPlay } from "@/components/HowToPlay";
import { Logbook } from "@/components/Logbook";
import { SettingsPanel } from "@/components/SettingsPanel";

export function Home() {
  const [info, setInfo] = useState<DayInfo | null | undefined>(undefined); // undefined = loading, null = failed
  const [now, setNow] = useState(0);
  const [played, setPlayed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [book, setBook] = useState<LogbookData | null>(null); // from localStorage, so client-only
  const lastRefetch = useRef(0);

  const load = useCallback(async () => {
    const d = await fetchDay();
    if (d) {
      setPlayed(d.day >= 1 && loadRun(d.day)?.phase === "done");
      setNow(Date.now() + d.offset);
      setBook(logbook(d.day));
    }
    setInfo(d);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!info) return;
    const id = setInterval(() => {
      const t = Date.now() + info.offset;
      setNow(t);
      // At zero the next round starts: ask the server which day it is now (and again every 3 s until it moves on).
      if (info.day >= 1 && t >= info.resetAt && Date.now() - lastRefetch.current > 3000) {
        lastRefetch.current = Date.now();
        void load();
      }
    }, 500);
    return () => clearInterval(id);
  }, [info, load]);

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
      {book ? <Logbook data={book} /> : null}
      <p>
        <Link href="/practice">{brand.t.practice}</Link>
      </p>
      <p>
        <button type="button" aria-expanded={showSettings} onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? brand.t.closeSettings : brand.t.openSettings}
        </button>
      </p>
      {showSettings ? <SettingsPanel /> : null}
      <footer>
        <Link href="/privacy">{brand.t.privacyLink}</Link>
      </footer>
    </main>
  );
}
