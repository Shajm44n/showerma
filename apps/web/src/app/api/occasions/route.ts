import { OCCASIONS, type OccasionKind } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Body = z.object({
  kind: z.enum(Object.keys(OCCASIONS) as [OccasionKind, ...OccasionKind[]]),
  date: z.iso.date(),
});

/** "I have a feast coming": FitEat shows before / on the day / after guidance around it. */
export const POST = route(async (req: Request) => {
  const { kind, date } = Body.parse(await req.json());
  const userId = await getUserId();
  const o = await db.occasion.create({ data: { userId, kind, date: new Date(`${date}T00:00:00Z`) } });
  return NextResponse.json(o);
});

export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const userId = await getUserId();
  await db.occasion.deleteMany({ where: { id, userId } });
  return NextResponse.json({ ok: true });
});
