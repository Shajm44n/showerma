import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    // One client per process (also survives hot reload in development).
    // DATABASE_POOL_MAX=1 for single-connection local servers (Prisma Dev / PGlite).
    const max = Number(process.env.DATABASE_POOL_MAX) || undefined;
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
  }
  return globalForPrisma.prisma;
}

/**
 * Prisma client, created lazily on first use so that `next build` works without a
 * database (e.g. in CI, or on Vercel before a database is attached).
 */
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
