import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { EmailSchema } from "@/lib/authSchemas";
import { db } from "@/lib/db";
import { escapeHtml, sendEmail } from "@/lib/email";
import { originOf } from "@/lib/oauth";
import { newToken } from "@/lib/tokens";
import { getProfile, getUserId } from "@/lib/user";

const Invite = z.object({ email: EmailSchema, relation: z.string().trim().min(1).max(40).default("family") });
const MAX_CARERS = 5;

/** Invite a family member to follow your progress (read-only) and send encouragement. */
export const POST = route(async (req: Request) => {
  const { email, relation } = Invite.parse(await req.json());
  const userId = await getUserId();
  const count = await db.familyLink.count({ where: { userId } });
  if (count >= MAX_CARERS) return NextResponse.json({ error: `You can invite up to ${MAX_CARERS} people.` }, { status: 400 });
  const { token, hash } = newToken();
  const link = await db.familyLink.create({ data: { userId, inviteEmail: email, relation, tokenHash: hash } });
  const name = (await getProfile(userId))?.name ?? "Someone";
  const url = `${originOf(req)}/family/join?token=${token}`;
  await sendEmail(
    email,
    `${name} invited you to FitEat`,
    `<p>${escapeHtml(name)} would like you to follow their healthy-eating progress on FitEat and cheer them on.</p><p><a href="${url}">${url}</a></p><p>You will see their daily calories, meals logged, streak and weight trend. You will not see their photos or chat.</p>`,
  );
  return NextResponse.json({ id: link.id, joinUrl: url });
});

/** Remove a link: the person being cared for removes a carer, or a carer stops following. */
export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const userId = await getUserId();
  await db.familyLink.deleteMany({ where: { id, OR: [{ userId }, { carerId: userId }] } });
  return NextResponse.json({ ok: true });
});
