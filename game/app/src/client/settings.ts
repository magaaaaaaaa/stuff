export type Settings = { corrections: boolean; reduceMotion: boolean; colorblind: boolean; clearOnReject: boolean; sound: boolean };

export const DEFAULT_SETTINGS: Settings = { corrections: true, reduceMotion: false, colorblind: false, clearOnReject: false, sound: true };

const KEY = "settings";

export function loadSettings(): Settings {
  return parseSettings(localStorage.getItem(KEY));
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export const SETTINGS_KEY = KEY;

/** Parses a stored settings string (as read by useLocalValue). */
export function parseSettings(raw: string | null | undefined): Settings {
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_SETTINGS };
    const out = { ...DEFAULT_SETTINGS };
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      if (typeof parsed[k] === "boolean") out[k] = parsed[k];
    }
    return out;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
