import { ProfileSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

export const POST = route(async (req: Request) => {
  const profile = ProfileSchema.parse(await req.json());
  const userId = await getUserId();
  const hadWeight = await db.weightEntry.count({ where: { userId } });
  await db.user.update({ where: { id: userId }, data: { profile } });
  if (!hadWeight) {
    await db.weightEntry.create({ data: { userId, date: new Date(), weightKg: profile.weightKg } });
  }
  return NextResponse.json({ ok: true });
});
