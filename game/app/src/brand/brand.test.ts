import { describe, expect, it } from "vitest";
import { brand } from "./brand";
import { LEVELS } from "@/lib/scoring";

describe("brand", () => {
  it("is complete for every level and rank", () => {
    for (const l of LEVELS) {
      expect(brand.levelNames[l]).toBeTruthy();
      expect(brand.levelLines[l]).toBeTruthy();
      expect(brand.levelEmoji[l]).toBeTruthy();
      expect(brand.levelColors[l]).toMatch(/^#/);
      expect(brand.levelColorsColorblind[l]).toMatch(/^#/);
    }
    expect(brand.rankNames).toHaveLength(5);
    expect(brand.rankVerdicts).toHaveLength(5);
    expect(brand.unlockNames).toHaveLength(6);
    expect(brand.missEmoji).toBeTruthy();
    expect(brand.missLine).toBeTruthy();
  });
  it("uses distinct level emoji, none fish or sea themed", () => {
    const all = [...Object.values(brand.levelEmoji), brand.missEmoji];
    expect(new Set(all).size).toBe(all.length);
    expect(all.join("")).not.toMatch(/[🐟🐠🐡🦈🐙🦐🦑🐳🐋🌊⚓🦀🐚]/u);
  });
  it("builds parametrised strings", () => {
    expect(brand.t.didYouMean("Москва")).toContain("«Москва»");
    expect(brand.t.firstPlayers(3)).toContain("3");
    expect(brand.t.betterThan(87)).toContain("87%");
  });
  it("mentions the rules in how-to-play", () => {
    expect(brand.t.howToPlay).toContain("7");
    expect(brand.t.howToPlay).toContain("25");
  });
});

describe("privacy copy", () => {
  const text = JSON.stringify(brand.t.privacy);
  it("states what is stored, per spec 5.4 and 5.8", () => {
    for (const w of ["идентификатор устройства", "по вопросам", "Сколько раз выбрали", "тренировочном", "введённые ответы", "Жалобы", "оценки", "хэш", "в памяти"]) {
      expect(text).toContain(w);
    }
    for (const w of ["имена", "почты", "телефонов", "аккаунтов", "рекламы"]) expect(text).toContain(w);
  });
  it("leaves the operator as a marked placeholder", () => {
    expect(brand.t.privacy.operatorPlaceholder).toMatch(/^\[ЗАПОЛНИТЬ/);
  });
});
