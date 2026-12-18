import { describe, expect, it } from "vitest";
import { cueNotes, createSound, noteGain } from "./sound";
import { parseSettings } from "./settings";

describe("cueNotes", () => {
  it("rung pitch rises with each rung", () => {
    for (let i = 0; i < 4; i++) {
      expect(cueNotes("rung", i + 1)[0].freq).toBeGreaterThan(cueNotes("rung", i)[0].freq);
    }
  });
  it("gem is a chord of at least three notes", () => {
    expect(cueNotes("gem").length).toBeGreaterThanOrEqual(3);
  });
  it("every cue has notes with positive durations", () => {
    for (const c of ["submit", "rung", "tick", "gem", "miss"] as const) {
      const notes = cueNotes(c, 0);
      expect(notes.length).toBeGreaterThan(0);
      notes.forEach((n) => expect(n.durMs).toBeGreaterThan(0));
    }
  });
});

describe("createSound", () => {
  it("is silent without an audio context", () => {
    const s = createSound(() => null);
    expect(() => s.play("gem")).not.toThrow();
    expect(() => s.unlock()).not.toThrow();
    expect(() => s.play("gem")).not.toThrow();
  });
  it("swallows errors from a broken context", () => {
    const s = createSound(() => {
      throw new Error("boom");
    });
    expect(() => s.unlock()).not.toThrow();
    expect(() => s.play("tick")).not.toThrow();
  });
  it("does nothing before unlock", () => {
    let made = 0;
    const s = createSound(() => {
      made++;
      return null;
    });
    s.play("submit");
    expect(made).toBe(0);
  });
});

describe("sound setting", () => {
  it("defaults to on", () => expect(parseSettings(null).sound).toBe(true));
  it("reads a stored false", () => expect(parseSettings('{"sound":false}').sound).toBe(false));
});

describe("noteGain", () => {
  it("keeps a cue's summed gain within 0.15", () => {
    for (const c of ["submit", "rung", "tick", "gem", "miss"] as const) {
      expect(noteGain(c) * cueNotes(c).length).toBeLessThanOrEqual(0.15);
    }
  });
});
