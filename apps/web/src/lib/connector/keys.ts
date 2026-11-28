import { createHash, randomBytes } from "node:crypto";
import { db } from "../db";

/**
 * Personal connector keys for FitEat's MCP server. The user pastes a key into their AI
 * assistant's connector settings (sent as `Authorization: Bearer <key>`). Only hashes are stored.
 */
const PREFIX = "fiteat_";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export async function createConnectorKey(userId: string, label: string) {
  const key = PREFIX + randomBytes(32).toString("base64url");
  const row = await db.connectorKey.create({
    data: { userId, keyHash: hash(key), hint: key.slice(-4), label: label.slice(0, 60) || "AI assistant" },
  });
  return { id: row.id, key };
}

/** Returns the user id for a valid key, and records when it was last used. */
export async function verifyConnectorKey(key: string | null): Promise<string | null> {
  if (!key || !key.startsWith(PREFIX) || key.length > 200) return null;
  const row = await db.connectorKey.findUnique({ where: { keyHash: hash(key) } });
  if (!row) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;
  await db.connectorKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row.userId;
}

export function bearer(req: Request): string | null {
  const h = req.headers.get("authorization");
  const m = h?.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() ?? null;
}
