import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/**": ["./drizzle/**"] },
  images: { remotePatterns: [{ protocol: "https", hostname: "images.pexels.com" }] },
};

export default nextConfig;
