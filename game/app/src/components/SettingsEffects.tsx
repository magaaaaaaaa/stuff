"use client";

import { useSettings } from "@/client/useSettings";

/** Mounted once in the layout so stored settings (reduce motion, colour-blind palette) apply on every page. */
export function SettingsEffects() {
  useSettings();
  return null;
}
