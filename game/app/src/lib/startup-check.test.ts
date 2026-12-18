import { describe, expect, it } from "vitest";
import { assertProductionEnv, productionEnvProblems } from "./startup-check";

const good = {
  NODE_ENV: "production",
  RECEIPT_SECRET: "a".repeat(64),
  IP_SALT: "b".repeat(32),
  EDITOR_PASSWORD: "c".repeat(24),
  DATABASE_URL: "postgres://u:p@db/game",
  LAUNCH_DATE: "2027-02-01",
};

describe("productionEnvProblems", () => {
  it("accepts a fully configured environment", () => {
    expect(productionEnvProblems(good)).toEqual([]);
  });
  it("flags a missing secret", () => {
    for (const k of ["RECEIPT_SECRET", "IP_SALT", "EDITOR_PASSWORD"] as const) {
      expect(productionEnvProblems({ ...good, [k]: undefined })).toEqual([`${k} is not set`]);
      expect(productionEnvProblems({ ...good, [k]: "" })).toEqual([`${k} is not set`]);
    }
  });
  it("flags .env.example placeholders, even long ones", () => {
    expect(productionEnvProblems({ ...good, RECEIPT_SECRET: "change-me" })[0]).toMatch(/RECEIPT_SECRET.*placeholder/);
    expect(productionEnvProblems({ ...good, EDITOR_PASSWORD: "change-me-as-well-and-long-enough-now" })[0]).toMatch(/EDITOR_PASSWORD.*placeholder/);
    expect(productionEnvProblems({ ...good, IP_SALT: "change-me-too" })[0]).toMatch(/IP_SALT.*placeholder/);
  });
  it("flags secrets shorter than 24 characters", () => {
    expect(productionEnvProblems({ ...good, IP_SALT: "x".repeat(23) })[0]).toMatch(/IP_SALT is too short/);
    expect(productionEnvProblems({ ...good, IP_SALT: "x".repeat(24) })).toEqual([]);
  });
  it("flags a missing database url and a missing or invalid launch date", () => {
    expect(productionEnvProblems({ ...good, DATABASE_URL: undefined })).toEqual(["DATABASE_URL is not set"]);
    expect(productionEnvProblems({ ...good, LAUNCH_DATE: undefined })).toEqual(["LAUNCH_DATE is not set"]);
    expect(productionEnvProblems({ ...good, LAUNCH_DATE: "2027-13-40" })[0]).toMatch(/LAUNCH_DATE is not a valid/);
  });
  it("reports every problem at once", () => {
    expect(productionEnvProblems({ NODE_ENV: "production" })).toHaveLength(5);
  });
});

describe("assertProductionEnv", () => {
  it("throws a clear error in production", () => {
    expect(() => assertProductionEnv({ ...good, RECEIPT_SECRET: "change-me" })).toThrow(/Refusing to start[\s\S]*RECEIPT_SECRET/);
  });
  it("does nothing outside production (dev fallback unchanged)", () => {
    expect(() => assertProductionEnv({ NODE_ENV: "development" })).not.toThrow();
    expect(() => assertProductionEnv({})).not.toThrow();
  });
  it("passes a good production environment", () => {
    expect(() => assertProductionEnv(good)).not.toThrow();
  });
});
