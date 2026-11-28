import { ProfileSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { todayLocal } from "@/lib/context";
import { getUserId } from "@/lib/user";

export const POST = route(async (req: Request) => {
  const profile = ProfileSchema.parse(await req.json());
  const userId = await getUserId();
  const hadWeight = await db.weightEntry.count({ where: { userId } });
  await db.user.update({ where: { id: userId }, data: { profile } });
  if (!hadWeight) {
    const date = todayLocal(profile);
    await db.weightEntry.create({ data: { userId, date: new Date(`${date}T00:00:00Z`), weightKg: profile.weightKg } });
  }
  return NextResponse.json({ ok: true });
});
