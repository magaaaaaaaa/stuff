"use client";

import { brand } from "@/brand/brand";
import { useLocalValue } from "@/client/useLocalValue";

const FLAG = "howToPlaySeen";

/** Shown once per device (flag in localStorage). */
export function HowToPlay() {
  const [seen, setSeen] = useLocalValue(FLAG);
  // undefined = not hydrated yet (server render), null = never seen.
  if (seen !== null) return null;
  return (
    <div className="dialog-backdrop">
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="howto-title">
        <h2 id="howto-title">{brand.t.howToPlayTitle}</h2>
        <p>{brand.t.howToPlay}</p>
        <button type="button" autoFocus onClick={() => setSeen("1")}>
          {brand.t.gotIt}
        </button>
      </section>
    </div>
  );
}
