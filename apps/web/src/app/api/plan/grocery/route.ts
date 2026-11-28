import { MealPlanSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Builds (or rebuilds) the weekly grocery list for the latest plan. */
export const POST = route(async () => {
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");
  const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const plan = MealPlanSchema.safeParse(latest?.plan);
  if (!latest || !plan.success) return jsonError(400, "Create a meal plan first.");
  const grocery = await getAI().groceryList(ctx, plan.data);
  await db.mealPlan.update({ where: { id: latest.id }, data: { grocery } });
  return NextResponse.json(grocery);
});

export const maxDuration = 300;
