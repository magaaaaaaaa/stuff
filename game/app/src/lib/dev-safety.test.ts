import { describe, expect, it } from "vitest";
import { assertSeedAllowed, databaseName } from "./dev-safety";

const ok = (databaseUrl: string, extra: { nodeEnv?: string; yes?: boolean } = {}) =>
  assertSeedAllowed({ databaseUrl, ...extra });

describe("databaseName", () => {
  it("takes the last path segment without the query", () => {
    expect(databaseName("postgres://u:p@h:5432/game_dev?sslmode=disable")).toBe("game_dev");
  });
  it("is empty for a url without a database", () => {
    expect(databaseName("postgres://u:p@h:5432")).toBe("");
  });
});

describe("assertSeedAllowed", () => {
  it("allows throwaway databases", () => {
    for (const n of ["game_dev", "game_e2e", "game_test", "game_loadtest"]) {
      expect(() => ok(`postgres://u:p@h/${n}`)).not.toThrow();
    }
  });
  it("refuses other databases without --yes", () => {
    expect(() => ok("postgres://u:p@h/game")).toThrow(/--yes/);
  });
  it("accepts --yes for other databases", () => {
    expect(() => ok("postgres://u:p@h/game", { yes: true })).not.toThrow();
  });
  it("refuses production even with --yes and a _dev name", () => {
    expect(() => ok("postgres://u:p@h/game_dev", { nodeEnv: "production", yes: true })).toThrow(/production/);
  });
  it("refuses an unparseable url", () => {
    expect(() => ok("not a url")).toThrow();
  });
});
