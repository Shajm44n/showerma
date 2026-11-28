import { MealLogInputSchema, sumNutrients } from "@fiteat/core";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

export const POST = route(async (req: Request) => {
  const input = MealLogInputSchema.parse(await req.json());
  const userId = await getUserId();
  const totals = sumNutrients(input.items);
  const meal = await db.meal.create({
    data: {
      userId,
      slot: input.slot,
      title: input.title,
      items: input.items,
      eatenAt: input.eatenAt ? new Date(input.eatenAt) : new Date(),
      photoPath: input.photoPath ?? null,
      cost: input.cost ?? null,
      ...totals,
    },
  });
  return NextResponse.json(meal);
});
