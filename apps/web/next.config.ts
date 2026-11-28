import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiteat/core"],
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
