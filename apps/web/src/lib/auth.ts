import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

export const SESSION_COOKIE = "fiteat_session";
const SESSION_DAYS = 30;

export class UnauthorizedError extends Error {
  constructor() {
    super("Please log in.");
  }
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a session and sets the httpOnly session cookie. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.session.create({ data: { tokenHash: tokenHash(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Returns the logged-in user's id, or null. Expired sessions are removed. */
export async function currentUserId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: tokenHash(token) } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.userId;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: tokenHash(token) } });
  jar.delete(SESSION_COOKIE);
}

/**
 * Optional invite code required to create an account on a test deployment
 * (SIGNUP_CODE, or the older APP_PASSCODE).
 */
export function signupCode(): string | null {
  return process.env.SIGNUP_CODE || process.env.APP_PASSCODE || null;
}
