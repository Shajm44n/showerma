import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiteat/core"],
  serverExternalPackages: ["pg"],
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
