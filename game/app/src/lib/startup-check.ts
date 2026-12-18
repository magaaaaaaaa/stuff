import { dayNumber } from "./day";

const MIN_SECRET_LENGTH = 24;
const SECRETS = ["RECEIPT_SECRET", "IP_SALT", "EDITOR_PASSWORD"] as const;

/**
 * What is wrong with the environment for a production start, one message per problem (empty when fine).
 * A secret must be set, must not be a placeholder from `.env.example` (`change-me...`) and must be at least
 * 24 characters (`openssl rand -hex 32` gives 64).
 */
export function productionEnvProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  for (const name of SECRETS) {
    const v = env[name];
    if (!v) problems.push(`${name} is not set`);
    else if (v.startsWith("change-me")) problems.push(`${name} is still the placeholder from .env.example`);
    else if (v.length < MIN_SECRET_LENGTH) problems.push(`${name} is too short (${v.length} characters, need at least ${MIN_SECRET_LENGTH})`);
  }
  if (!env.DATABASE_URL) problems.push("DATABASE_URL is not set");
  if (!env.LAUNCH_DATE) problems.push("LAUNCH_DATE is not set");
  else {
    try {
      dayNumber(new Date(), env.LAUNCH_DATE);
    } catch {
      problems.push(`LAUNCH_DATE is not a valid YYYY-MM-DD date: ${env.LAUNCH_DATE}`);
    }
  }
  return problems;
}

/** Throws a readable error listing every problem when NODE_ENV=production; does nothing otherwise. */
export function assertProductionEnv(env: Record<string, string | undefined> = process.env): void {
  if (env.NODE_ENV !== "production") return;
  const problems = productionEnvProblems(env);
  if (problems.length === 0) return;
  throw new Error(
    `Refusing to start: the production environment is not configured safely.\n- ${problems.join("\n- ")}\n` +
      "Fill in every value in .env (generate secrets with: openssl rand -hex 32).",
  );
}
