import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

// Sentry is only applied when building for Node.js (Vercel / local).
// OpenNext / Cloudflare Workers builds skip Sentry source map uploads
// because the edge runtime does not support the Sentry webpack plugin.
const isCloudflareBuild =
  process.env.NEXT_RUNTIME === "edge" ||
  process.env.CF_PAGES === "1" ||
  process.env.CLOUDFLARE_BUILD === "1";

if (!isCloudflareBuild) {
  const { withSentryConfig } = require("@sentry/nextjs/config");
  module.exports = withSentryConfig(nextConfig, {
    org: "pruning-labs",
    project: "motivecho",
    silent: !process.env.CI,
    widenClientFileUpload: true,
    tunnelRoute: "/monitoring",
    webpack: {
      treeshake: {
        removeDebugLogging: true,
      },
      automaticVercelMonitors: true,
    },
  });
} else {
  module.exports = nextConfig;
}
