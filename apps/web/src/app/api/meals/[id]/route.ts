import { FoodItemSchema, MealSlot, sumNutrients } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Patch = z.object({
  slot: MealSlot.optional(),
  title: z.string().trim().min(1).max(120).optional(),
  items: z.array(FoodItemSchema).min(1).max(30).optional(),
  eatenAt: z.iso.datetime().optional(),
  cost: z.number().min(0).max(1_000_000).nullable().optional(),
  removePhoto: z.literal(true).optional(),
});

type Params = { params: Promise<{ id: string }> };

async function ownMeal(id: string) {
  const userId = await getUserId();
  return db.meal.findFirst({ where: { id, userId } });
}

/** Edit a logged meal: name, meal slot, time, items (totals are recalculated), cost, photo. */
export const PATCH = route(async (req: Request, { params }: Params) => {
  const { id } = await params;
  const meal = await ownMeal(id);
  if (!meal) return jsonError(404, "Meal not found.");
  const body = Patch.parse(await req.json());
  const totals = body.items ? sumNutrients(body.items) : {};
  const updated = await db.meal.update({
    where: { id },
    data: {
      ...(body.slot && { slot: body.slot }),
      ...(body.title && { title: body.title }),
      ...(body.items && { items: body.items, ...totals }),
      ...(body.eatenAt && { eatenAt: new Date(body.eatenAt) }),
      ...(body.cost !== undefined && { cost: body.cost }),
      ...(body.removePhoto && { photoPath: null }),
    },
  });
  return NextResponse.json(updated);
});

export const DELETE = route(async (_req: Request, { params }: Params) => {
  const { id } = await params;
  const meal = await ownMeal(id);
  if (!meal) return jsonError(404, "Meal not found.");
  await db.meal.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
