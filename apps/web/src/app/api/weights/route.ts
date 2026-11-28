import { WeightEntryInputSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

export const POST = route(async (req: Request) => {
  const input = WeightEntryInputSchema.parse(await req.json());
  const userId = await getUserId();
  const entry = await db.weightEntry.create({
    data: { userId, weightKg: input.weightKg, date: input.date ? new Date(input.date) : new Date() },
  });
  return NextResponse.json(entry);
});
