// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { brand } from "@/brand/brand";
import { shareResult, shareText } from "./share";

const E = brand.levelEmoji;

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("shareText", () => {
  it("is the brand.t.shareText template filled with one emoji per question and the link", () => {
    const emojis = `${E.obvious}${E.rare}${brand.missEmoji}${E.deep}${E.gem}${E.solid}${E.deep}`;
    expect(shareText(12, 240, ["obvious", "rare", null, "deep", "gem", "solid", "deep"])).toBe(
      brand.t.shareText(12, 240, emojis, brand.url),
    );
  });
  it("uses the link it is given (BRAND_URL from the server) over the placeholder", () => {
    const text = shareText(1, 10, Array(7).fill(null), "https://game.example/x");
    expect(text).toContain("https://game.example/x");
    expect(text).not.toContain(brand.url);
  });
});

function define(name: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true });
}

describe("shareResult", () => {
  it("uses navigator.share when available", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    define("share", share);
    expect(await shareResult("t")).toBe("shared");
    expect(share).toHaveBeenCalledWith({ text: "t" });
  });

  it("treats a cancelled share sheet as done, not as a failure", async () => {
    define("share", vi.fn().mockRejectedValue(new DOMException("x", "AbortError")));
    expect(await shareResult("t")).toBe("cancelled");
  });

  it("falls back to the clipboard when share fails", async () => {
    define("share", vi.fn().mockRejectedValue(new Error("nope")));
    const writeText = vi.fn().mockResolvedValue(undefined);
    define("clipboard", { writeText });
    expect(await shareResult("t")).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("t");
  });

  it("copies when there is no share at all", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    define("clipboard", { writeText });
    expect(await shareResult("t")).toBe("copied");
  });

  it("reports failure when both fail, so the UI can show the text", async () => {
    define("clipboard", { writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    expect(await shareResult("t")).toBe("failed");
    Reflect.deleteProperty(navigator, "clipboard");
    expect(await shareResult("t")).toBe("failed");
  });
});
