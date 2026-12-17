// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { getDeviceId } from "./device";
import { clearRun, freshRun, loadRun, saveRun, type RunState } from "./runState";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "./settings";

beforeEach(() => localStorage.clear());

const sample = (day: number): RunState => ({
  day,
  runId: crypto.randomUUID(),
  slot: 2,
  phase: "answer",
  deadline: 1_800_000_000_000,
  openToken: "tok",
  results: [
    { slot: 0, canonical: "Париж", level: "obvious", points: 10 },
    { slot: 1, canonical: null, level: null, points: 0 },
  ],
  receipts: ["r0", "r1"],
});

describe("runState", () => {
  it("round-trips a run under its own day and returns null for other days", () => {
    const s = sample(5);
    saveRun(s);
    expect(loadRun(s.day)).toEqual(s);
    expect(loadRun(s.day + 1)).toBeNull();
    expect(localStorage.getItem("run:5")).not.toBeNull();
  });

  it("keeps practice (day 0) apart from a real day", () => {
    saveRun(sample(0));
    expect(loadRun(1)).toBeNull();
    expect(loadRun(0)?.day).toBe(0);
  });

  it("returns null for corrupt or mismatching stored data", () => {
    localStorage.setItem("run:7", "{not json");
    expect(loadRun(7)).toBeNull();
    localStorage.setItem("run:8", JSON.stringify({ ...sample(9) }));
    expect(loadRun(8)).toBeNull();
    localStorage.setItem("run:9", JSON.stringify({ day: 9, runId: "x" }));
    expect(loadRun(9)).toBeNull();
  });

  it("gives every fresh run its own runId and clears on request", () => {
    const a = freshRun(3);
    const b = freshRun(3);
    expect(a.runId).not.toBe(b.runId);
    expect(a).toMatchObject({ day: 3, slot: 0, phase: "preview", results: [], receipts: [] });
    saveRun(a);
    clearRun(3);
    expect(loadRun(3)).toBeNull();
  });
});

describe("device id", () => {
  it("is a stable uuid", () => {
    const id = getDeviceId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(getDeviceId()).toBe(id);
  });
});

describe("settings", () => {
  it("defaults, persists and tolerates garbage", () => {
    expect(loadSettings()).toEqual({ corrections: true, reduceMotion: false, colorblind: false, clearOnReject: false });
    saveSettings({ ...DEFAULT_SETTINGS, colorblind: true });
    expect(loadSettings().colorblind).toBe(true);
    localStorage.setItem("settings", "zzz");
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
