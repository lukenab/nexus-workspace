import type { NextConfig } from "next";
import { securityHeaders } from "./src/config/security-headers";

const nextConfig: NextConfig = {
  // A self-contained server (.next/standalone) for the Dockerfile; Vercel ignores it. Nothing in the app needs a Vercel-only feature.
  output: "standalone",
  // The scenes (Sài Gòn, Hồ Gươm) are read from disk when they are rendered; make sure the standalone build ships them.
  outputFileTracingIncludes: { "/*": ["./src/assets/scene/city-scene.svg", "./src/assets/scene/saigon-tidy-scene.svg", "./src/assets/scene/hoguom-scene.svg"] },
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
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders({ dev: process.env.NODE_ENV !== "production" }) }];
  },
  async redirects() {
    return [{ source: "/", destination: "/today", permanent: false }];
  },
};

export default nextConfig;
