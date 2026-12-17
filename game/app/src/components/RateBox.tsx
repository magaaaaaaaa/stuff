"use client";

import { useState } from "react";
import { brand } from "@/brand/brand";
import { postJson } from "@/client/api";
import { getDeviceId } from "@/client/device";

const key = (day: number) => `rating:${day}`;

function stored(day: number): number {
  try {
    const n = Number(localStorage.getItem(key(day)));
    return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0;
  } catch {
    return 0;
  }
}

/** 1-5 rating of today's round. The choice is kept on the device and sent to the server (one row per device and day). */
export function RateBox({ day }: { day: number }) {
  const [stars, setStars] = useState(() => stored(day));
  const [error, setError] = useState(false);
  async function rate(n: number) {
    setError(false);
    const res = await postJson("/api/rate", { day, deviceId: getDeviceId(), stars: n });
    if (res.status !== 200) return setError(true);
    setStars(n);
    try {
      localStorage.setItem(key(day), String(n));
    } catch {
      // not persisted locally; the server still has it
    }
  }
  return (
    <section aria-labelledby="rate-title">
      <h2 id="rate-title">{brand.t.ratePrompt}</h2>
      <div className="stars" role="group" aria-labelledby="rate-title">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className="star" aria-pressed={n === stars} aria-label={brand.t.rateStar(n)} onClick={() => void rate(n)}>
            {n <= stars ? "★" : "☆"}
          </button>
        ))}
      </div>
      {stars ? <p role="status">{brand.t.thanks}</p> : null}
      {error ? <p role="alert">{brand.t.errorGeneric}</p> : null}
    </section>
  );
}
