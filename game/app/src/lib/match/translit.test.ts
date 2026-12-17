import { describe, expect, it } from "vitest";
import { latinToCyrillic, layoutSwap } from "./translit";

describe("layoutSwap", () => {
  it("swaps QWERTY to ЙЦУКЕН", () => {
    expect(layoutSwap("ghbdtn")).toBe("привет");
    expect(layoutSwap("vjcrdf")).toBe("москва");
  });
  it("maps punctuation keys", () => {
    expect(layoutSwap("[];',.`")).toBe("хъжэбюе");
  });
  it("uppercase Latin gives lowercase Cyrillic", () => expect(layoutSwap("GHBDTN")).toBe("привет"));
  it("passes unmapped characters through", () => {
    expect(layoutSwap("ghbdtn 1!")).toBe("привет 1!");
    expect(layoutSwap("привет")).toBe("привет");
  });
});

describe("latinToCyrillic", () => {
  it("transliterates basics", () => {
    expect(latinToCyrillic("moskva")).toBe("москва");
    expect(latinToCyrillic("shchuka")).toBe("щука");
  });
  it("handles each multi-letter group", () => {
    expect(latinToCyrillic("schuka")).toBe("щука");
    expect(latinToCyrillic("sh ch zh kh ts ya yu yo ye")).toBe("ш ч ж х ц я ю е е");
  });
  it("handles single-letter fallbacks", () => {
    expect(latinToCyrillic("y j x w q c h")).toBe("ы й кс в к к х");
  });
  it("prefers the longest group (shch before sh)", () =>
    expect(latinToCyrillic("shchi")).toBe("щи"));
  it("is case-insensitive, lowercases output", () => expect(latinToCyrillic("MOSKVA")).toBe("москва"));
  it("keeps Cyrillic, digits and spaces", () =>
    expect(latinToCyrillic("Moskва 1")).toBe("москва 1"));
});
