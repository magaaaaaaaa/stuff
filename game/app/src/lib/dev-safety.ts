/** Guards for the destructive dev scripts (seed-dev, loadtest): never run them against a real database. */

const THROWAWAY_SUFFIXES = ["_dev", "_e2e", "_test", "_loadtest"];

/** Database name of a postgres URL (last path segment, no query); empty when there is none. */
export function databaseName(url: string): string {
  return new URL(url).pathname.replace(/^\//, "").split("/")[0] ?? "";
}

/**
 * Throws unless seeding is safe: never in production, and only into a database whose name ends in
 * _dev/_e2e/_test/_loadtest, unless `yes` (the --yes flag) says the caller knows what they are doing.
 */
export function assertSeedAllowed(o: { databaseUrl: string; nodeEnv?: string; yes?: boolean }): void {
  if (o.nodeEnv === "production") throw new Error("refusing to seed: NODE_ENV=production");
  const name = databaseName(o.databaseUrl);
  if (o.yes) return;
  if (!THROWAWAY_SUFFIXES.some((s) => name.endsWith(s))) {
    throw new Error(
      `refusing to seed database "${name}": its name must end in ${THROWAWAY_SUFFIXES.join("/")}, or pass --yes`,
    );
  }
}
