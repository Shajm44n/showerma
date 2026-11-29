import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { audit, one } from "./db";

/**
 * Admins sign in with their own FitEat account. Only emails in ADMIN_EMAILS may enter, and the
 * session is a signed cookie (ADMIN_SECRET). With either missing, nobody can sign in.
 */
export const COOKIE = "fiteat_admin";
const HOURS = 12;

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function secret(): string | null {
  const s = process.env.ADMIN_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

export const configured = () => Boolean(secret() && adminEmails().length);

const sign = (payload: string, key: string) => createHmac("sha256", key).update(payload).digest("base64url");

export function makeToken(email: string, now = Date.now()): string {
  const key = secret();
  if (!key) throw new Error("ADMIN_SECRET is not set");
  const payload = Buffer.from(JSON.stringify({ e: email, x: now + HOURS * 3600_000 })).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

/** The admin's email if the token is valid, unexpired and still on the allowlist. */
export function readToken(token: string | undefined, now = Date.now()): string | null {
  const key = secret();
  if (!key || !token) return null;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const want = Buffer.from(sign(payload, key));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { e, x } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e: string; x: number };
    return x > now && adminEmails().includes(e) ? e : null;
  } catch {
    return null;
  }
}

export async function currentAdmin(): Promise<string | null> {
  return readToken((await cookies()).get(COOKIE)?.value);
}

/** Use at the top of every page: the admin's email, or a redirect to sign in. */
export async function requireAdmin(): Promise<string> {
  const admin = await currentAdmin();
  if (!admin) redirect("/login");
  return admin;
}

// Same scrypt format as the FitEat app: scrypt$N$r$p$salt$hash (base64).
function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [scheme, n, r, p, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const key = await derive(password, Buffer.from(saltB64, "base64"), Number(n), Number(r), Number(p));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Slow down guessing: a few failures per email per 15 minutes (per server instance).
const failures = new Map<string, number[]>();
const WINDOW = 15 * 60_000;
const MAX_FAILURES = 5;

export async function login(emailRaw: string, password: string): Promise<string | null> {
  if (!configured()) return "Admin isn't set up yet: set ADMIN_EMAILS and ADMIN_SECRET.";
  const email = emailRaw.trim().toLowerCase();
  const now = Date.now();
  const recent = (failures.get(email) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= MAX_FAILURES) return "Too many attempts. Try again in 15 minutes.";
  const allowed = adminEmails().includes(email);
  const user = allowed ? await one<{ passwordHash: string | null }>(`SELECT "passwordHash" FROM "User" WHERE email = $1`, [email]) : null;
  const ok = allowed && (await verifyPassword(password, user?.passwordHash));
  if (!ok) {
    failures.set(email, [...recent, now]);
    await audit(email.slice(0, 120), "login_failed");
    return "Wrong email or password, or this account isn't an admin.";
  }
  failures.delete(email);
  (await cookies()).set(COOKIE, makeToken(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: HOURS * 3600,
  });
  await audit(email, "login");
  return null;
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
