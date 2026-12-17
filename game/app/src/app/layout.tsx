import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { brand } from "@/brand/brand";
import { SettingsEffects } from "@/components/SettingsEffects";
import { LEVELS } from "@/lib/scoring";
import "./globals.css";

export const metadata: Metadata = {
  title: brand.name,
  description: brand.t.metaDescription,
};

/** Level colours come from brand.ts; CSS only reads the variables (the colour-blind set is switched by a data attribute). */
const levelVars = Object.fromEntries(
  LEVELS.flatMap((l) => [
    [`--level-${l}`, brand.levelColors[l]],
    [`--level-${l}-cb`, brand.levelColorsColorblind[l]],
  ]),
) as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" style={levelVars}>
      <body>
        <SettingsEffects />
        {children}
      </body>
    </html>
  );
}
