import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { LoginSchema } from "@/lib/authSchemas";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export const POST = route(async (req: Request) => {
  const { email, password } = LoginSchema.parse(await req.json());
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return jsonError(401, "Wrong email or password.");
  }
  await startSession(user.id);
  return NextResponse.json({ ok: true, hasProfile: Boolean(user.profile) });
});
