import { ACTIVITIES, activityCalories, type ActivityKind } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Body = z.object({
  kind: z.enum(Object.keys(ACTIVITIES) as [ActivityKind, ...ActivityKind[]]),
  minutes: z.number().int().min(5).max(300),
});

/** Logs exercise for today; part of the burned calories is added to today's target. */
export const POST = route(async (req: Request) => {
  const { kind, minutes } = Body.parse(await req.json());
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");
  const kcal = activityCalories(kind, minutes, ctx.profile.weightKg);
  const a = await db.activity.create({ data: { userId, kind, minutes, kcal, date: new Date(`${ctx.todayDate}T00:00:00Z`) } });
  return NextResponse.json(a);
});

export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const userId = await getUserId();
  await db.activity.deleteMany({ where: { id, userId } });
  return NextResponse.json({ ok: true });
});
