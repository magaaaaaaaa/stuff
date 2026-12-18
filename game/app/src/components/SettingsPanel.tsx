"use client";

import { brand } from "@/brand/brand";
import type { Settings } from "@/client/settings";
import { useSettings } from "@/client/useSettings";

const ROWS: { key: keyof Settings; label: string }[] = [
  { key: "corrections", label: brand.t.settingCorrections },
  { key: "reduceMotion", label: brand.t.settingReduceMotion },
  { key: "colorblind", label: brand.t.settingColorblind },
  { key: "clearOnReject", label: brand.t.settingClearOnReject },
  { key: "sound", label: brand.t.settingSound },
];

export function SettingsPanel() {
  const [settings, update] = useSettings();
  return (
    <fieldset className="settings">
      <legend>{brand.t.settingsTitle}</legend>
      {ROWS.map((r) => (
        <label key={r.key} className="check">
          <input type="checkbox" checked={settings[r.key]} onChange={(e) => update({ [r.key]: e.target.checked })} /> {r.label}
        </label>
      ))}
    </fieldset>
  );
}
