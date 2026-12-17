import { useEffect, useMemo } from "react";
import { parseSettings, SETTINGS_KEY, type Settings } from "./settings";
import { useLocalValue } from "./useLocalValue";

/** Settings as React state; also mirrors them onto <html> so CSS can react (reduce motion, colour-blind palette). */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [raw, setRaw] = useLocalValue(SETTINGS_KEY);
  const settings = useMemo(() => parseSettings(raw), [raw]);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.reduceMotion = settings.reduceMotion ? "1" : "0";
    el.dataset.colorblind = settings.colorblind ? "1" : "0";
  }, [settings.reduceMotion, settings.colorblind]);
  return [settings, (patch) => setRaw(JSON.stringify({ ...settings, ...patch }))];
}
