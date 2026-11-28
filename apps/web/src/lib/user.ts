import { ProfileSchema, type Profile } from "@fiteat/core";
import { currentUserId, UnauthorizedError } from "./auth";
import { db } from "./db";

/** The logged-in user's id. Throws UnauthorizedError (→ 401 / redirect to /login) if not logged in. */
export async function getUserId(): Promise<string> {
  const id = await currentUserId();
  if (!id) throw new UnauthorizedError();
  return id;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const user = await db.user.findUnique({ where: { id: userId } });
  const parsed = ProfileSchema.safeParse(user?.profile);
  return parsed.success ? parsed.data : null;
}
