import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { PasswordSchema } from "@/lib/authSchemas";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const Body = z.object({ token: z.string().min(20).max(200), password: PasswordSchema });

export const POST = route(async (req: Request) => {
  const { token, password } = Body.parse(await req.json());
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: createHash("sha256").update(token).digest("hex") } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) return jsonError(400, "This reset link has expired. Ask for a new one.");
  await db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });
  await db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(password) } });
  // Log out everywhere else, then log in here.
  await db.session.deleteMany({ where: { userId: reset.userId } });
  await startSession(reset.userId);
  return NextResponse.json({ ok: true });
});
