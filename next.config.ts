import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server (.next/standalone) for the Dockerfile; Vercel ignores it. Nothing in the app needs a Vercel-only feature.
  output: "standalone",
  // The city scene is read from disk when it is rendered; make sure the standalone build ships it.
  outputFileTracingIncludes: { "/*": ["./src/assets/scene/city-scene.svg"] },
  experimental: {
    agentFeedback: true,
  },
  // Spotify only accepts loopback IP redirect URIs, so dev runs on http://127.0.0.1:3100.
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [{ source: "/", destination: "/today", permanent: false }];
  },
};

export default nextConfig;
