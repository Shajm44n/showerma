import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { signupCode, startSession } from "@/lib/auth";
import { CONSENT_VERSION, SignupSchema } from "@/lib/authSchemas";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

/** The single shared user from before accounts existed; the first account claims its data. */
const LEGACY_DEMO_USER_ID = "demo-user";

export const POST = route(async (req: Request) => {
  const { email, password, inviteCode } = SignupSchema.parse(await req.json());
  const code = signupCode();
  if (code && inviteCode !== code) return jsonError(403, "That invite code isn't right.");
  if (await db.user.findUnique({ where: { email } })) return jsonError(409, "An account with this email already exists. Log in instead.");

  const passwordHash = await hashPassword(password);
  const anyAccount = await db.user.count({ where: { email: { not: null } } });
  const legacy = anyAccount === 0 ? await db.user.findUnique({ where: { id: LEGACY_DEMO_USER_ID } }) : null;

  const user = legacy
    ? await db.user.update({ where: { id: legacy.id }, data: { email, passwordHash, consentAt: new Date(), consentVersion: CONSENT_VERSION } })
    : await db.user.create({ data: { email, passwordHash, consentAt: new Date(), consentVersion: CONSENT_VERSION } });
  await startSession(user.id);
  return NextResponse.json({ ok: true, hasProfile: Boolean(user.profile) });
});
