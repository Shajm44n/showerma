import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getProfile, getUserId } from "@/lib/user";

const Body = z.object({ toUserId: z.string().min(1), message: z.string().trim().min(1).max(200) });

/** A carer sends a short message of encouragement; it appears on the person's Today screen. */
export const POST = route(async (req: Request) => {
  const { toUserId, message } = Body.parse(await req.json());
  const userId = await getUserId();
  const link = await db.familyLink.findFirst({ where: { userId: toUserId, carerId: userId, status: "active" } });
  if (!link) return jsonError(403, "You are not following this person.");
  const fromName = (await getProfile(userId))?.name ?? "Family";
  await db.cheer.create({ data: { toUserId, fromName, message } });
  return NextResponse.json({ ok: true });
});

/** Mark my cheers as read (dismiss them from Today). */
export const PUT = route(async () => {
  const userId = await getUserId();
  await db.cheer.updateMany({ where: { toUserId: userId, readAt: null }, data: { readAt: new Date() } });
  return NextResponse.json({ ok: true });
});
