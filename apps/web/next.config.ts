import { resolve } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@rivorn/shared", "@rivorn/risk-core", "@rivorn/phoenix-adapter", "@rivorn/receipts", "@rivorn/sandbox"],
  serverExternalPackages: ["litesvm", "@ellipsis-labs/rise"],
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  outputFileTracingIncludes: {
    "/api/**/*": ["../../fixtures/*.json", "../../.phoenix-programs/*.so", "../../.phoenix-programs/manifest.json"],
  },
  outputFileTracingExcludes: {
    "/api/**/*": ["../../.git/**", "../../.reference/**", "../../notes/**", "../../tests/**", "../../receipts/**", "**/.next/cache/**"],
  },
};

export default config;
