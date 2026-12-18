import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Trace from game/ (the app imports ../shared), so the standalone server is .next/standalone/app/server.js wherever the repo is checked out.
  outputFileTracingRoot: path.resolve(__dirname, ".."),
};

export default nextConfig;
