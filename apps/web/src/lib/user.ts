import { ProfileSchema, type Profile } from "@fiteat/core";
import { db } from "./db";

/**
 * TODO(auth): FitEat stores health data. Replace this single demo user with real
 * authentication (and per-user access checks on every route) before any deployment.
 */
export const DEMO_USER_ID = "demo-user";

export async function getUserId(): Promise<string> {
  await db.user.upsert({ where: { id: DEMO_USER_ID }, update: {}, create: { id: DEMO_USER_ID } });
  return DEMO_USER_ID;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const user = await db.user.findUnique({ where: { id: userId } });
  const parsed = ProfileSchema.safeParse(user?.profile);
  return parsed.success ? parsed.data : null;
}
