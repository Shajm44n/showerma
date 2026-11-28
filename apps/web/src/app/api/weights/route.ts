import { WeightEntryInputSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { todayLocal } from "@/lib/context";
import { getProfile, getUserId } from "@/lib/user";

export const POST = route(async (req: Request) => {
  const input = WeightEntryInputSchema.parse(await req.json());
  const userId = await getUserId();
  // Weigh-ins are calendar days: stored as UTC midnight of the user's local date.
  const date = input.date ?? todayLocal(await getProfile(userId));
  const entry = await db.weightEntry.create({ data: { userId, weightKg: input.weightKg, date: new Date(`${date}T00:00:00Z`) } });
  return NextResponse.json(entry);
});
