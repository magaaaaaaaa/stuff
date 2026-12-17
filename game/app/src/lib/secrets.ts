/** Reads a secret from env at call time; throws in production when missing. */
export function secret(name: "RECEIPT_SECRET" | "IP_SALT"): string {
  const v = process.env[name];
  if (v) return v;
  if (process.env.NODE_ENV === "production") throw new Error(`${name} is not set`);
  return `dev-insecure-${name}`;
}
