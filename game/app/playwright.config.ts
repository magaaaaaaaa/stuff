import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
/** Set to test an already running server (e.g. the production build) instead of starting `next dev`. */
const BASE_URL = process.env.E2E_BASE_URL;

/** Preinstalled Chromium (any revision) when Playwright's own download is not available. */
function chromiumPath(): string | undefined {
  if (process.env.E2E_CHROMIUM) return process.env.E2E_CHROMIUM;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? "/opt/pw-browsers";
  if (!existsSync(root)) return undefined;
  const dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  const exe = dir && path.join(root, dir, "chrome-linux64", "chrome");
  return exe && existsSync(exe) ? exe : undefined;
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: BASE_URL ?? `http://localhost:${PORT}`,
    trace: "off",
    launchOptions: { executablePath: chromiumPath(), args: ["--no-sandbox"] },
  },
  webServer: BASE_URL
    ? undefined
    : {
        // DATABASE_URL and LAUNCH_DATE come from the environment (scripts/e2e.sh sets them).
        command: `npx next dev -p ${PORT}`,
        url: `http://localhost:${PORT}/api/day`,
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
