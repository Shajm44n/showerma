import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { EmailSchema } from "@/lib/authSchemas";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { originOf } from "@/lib/oauth";

const Body = z.object({ email: EmailSchema });

/** Sends a reset link. Always answers the same way, so it doesn't reveal who has an account. */
export const POST = route(async (req: Request) => {
  const { email } = Body.parse(await req.json());
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const token = randomBytes(32).toString("base64url");
    await db.passwordReset.create({
      data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    const link = `${originOf(req)}/reset-password?token=${token}`;
    await sendEmail(
      email,
      "Reset your FitEat password",
      `<p>Someone asked to reset your FitEat password. If it was you, open this link within 1 hour:</p><p><a href="${link}">${link}</a></p><p>If you didn't ask, ignore this email; your password stays the same.</p>`,
    );
  }
  return NextResponse.json({ ok: true });
});
