import { Pool, type QueryResultRow } from "pg";

/**
 * Plain SQL against FitEat's database. Admin only reads app data; its one write is the
 * AdminAudit log. Point DATABASE_URL at a role with SELECT on the app tables and INSERT on
 * "AdminAudit" (see README).
 */
const g = globalThis as unknown as { adminPool?: Pool };

function pool(): Pool {
  if (!g.adminPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    g.adminPool = new Pool({ connectionString, max: Number(process.env.DATABASE_POOL_MAX) || 3 });
  }
  return g.adminPool;
}

export async function q<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query<T>(sql, params)).rows;
}

export async function one<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}

export async function audit(admin: string, action: string, target: string | null = null) {
  try {
    await pool().query(`INSERT INTO "AdminAudit" (id, admin, action, target) VALUES ($1, $2, $3, $4)`, [
      `aud_${crypto.randomUUID()}`,
      admin,
      action,
      target?.slice(0, 200) ?? null,
    ]);
  } catch (err) {
    console.error("audit write failed", (err as Error).message);
  }
}
