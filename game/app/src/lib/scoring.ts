export type Level = "obvious" | "solid" | "rare" | "deep" | "gem";
export const QUESTION_TYPES = ["filter", "property", "wordplay", "category", "specialist"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const LEVELS = ["obvious", "solid", "rare", "deep", "gem"] as const satisfies readonly Level[];

export const LEVEL_POINTS: Record<Level, number> = {
  obvious: 10,
  solid: 30,
  rare: 60,
  deep: 85,
  gem: 100,
};

export const MAX_TOTAL = 700;

/** Rank band for a 0-700 total: 0-150, 151-250, 251-350, 351-449, 450+. */
export function rankBand(total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 150) return 0;
  if (total <= 250) return 1;
  if (total <= 350) return 2;
  if (total <= 449) return 3;
  return 4;
}
