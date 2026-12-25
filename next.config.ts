import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/**": ["./drizzle/**"] },
  // Dish photos are shrunk in the browser first; this leaves room for a large one.
  experimental: { serverActions: { bodySizeLimit: "3.5mb" } },
  images: { remotePatterns: [{ protocol: "https", hostname: "images.pexels.com" }] },
};

export default nextConfig;
