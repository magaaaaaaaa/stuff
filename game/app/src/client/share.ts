import { brand } from "@/brand/brand";
import type { Level } from "@/lib/scoring";

/** One emoji per question by level (null is a miss), laid out by the template in brand.t.shareText. */
export function shareText(day: number, total: number, levels: (Level | null)[], url: string = brand.url): string {
  const emojis = levels.map((l) => (l ? brand.levelEmoji[l] : brand.missEmoji)).join("");
  return brand.t.shareText(day, total, emojis, url);
}

export type ShareOutcome = "shared" | "cancelled" | "copied" | "failed";

/** navigator.share when there is one, else (or when it fails) the clipboard; "failed" means show the text to copy by hand. */
export async function shareResult(text: string): Promise<ShareOutcome> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
