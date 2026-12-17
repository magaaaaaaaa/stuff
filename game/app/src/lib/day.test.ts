import { describe, expect, it } from "vitest";
import { DAY_OFFSET_MS, dayNumber, dayResetAt } from "./day";

const LAUNCH = "2027-02-01";

describe("day maths (UTC+5 fixed)", () => {
  it("offset is five hours", () => expect(DAY_OFFSET_MS).toBe(18_000_000));
  it("switches day at 00:00 Astana", () => {
    expect(dayNumber(new Date("2027-01-31T19:00:00Z"), LAUNCH)).toBe(1);
    expect(dayNumber(new Date("2027-01-31T18:59:59Z"), LAUNCH)).toBe(0);
    expect(dayNumber(new Date("2027-02-01T18:59:59Z"), LAUNCH)).toBe(1);
    expect(dayNumber(new Date("2027-02-02T18:59:59Z"), LAUNCH)).toBe(2);
    expect(dayNumber(new Date("2027-02-02T19:00:00Z"), LAUNCH)).toBe(3);
  });
  it("computes the reset instant", () => {
    expect(dayResetAt(1, LAUNCH).toISOString()).toBe("2027-02-01T19:00:00.000Z");
    expect(dayResetAt(2, LAUNCH).toISOString()).toBe("2027-02-02T19:00:00.000Z");
  });
  it("reset instant is the first instant of the next day", () => {
    const r = dayResetAt(5, LAUNCH);
    expect(dayNumber(new Date(r.getTime() - 1), LAUNCH)).toBe(5);
    expect(dayNumber(r, LAUNCH)).toBe(6);
  });
  it("rejects a malformed launch date", () => {
    expect(() => dayNumber(new Date(), "2027-2-1")).toThrow();
    expect(() => dayNumber(new Date(), "2027-02-30")).toThrow();
  });
});
