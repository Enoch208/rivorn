import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@rivorn/shared", "@rivorn/risk-core", "@rivorn/phoenix-adapter", "@rivorn/receipts", "@rivorn/sandbox"],
  serverExternalPackages: ["litesvm", "@ellipsis-labs/rise"],
};

export default config;
