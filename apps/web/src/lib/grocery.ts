import { GroceryListSchema, toBuy, type GroceryList } from "@fiteat/core";
import { db } from "./db";

/** The latest plan's grocery list, the items still to buy, and the plan id. */
export async function loadGrocery(userId: string) {
  const [latest, pantry] = await Promise.all([
    db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.pantryItem.findMany({ where: { userId }, select: { name: true } }),
  ]);
  const parsed = GroceryListSchema.safeParse(latest?.grocery);
  if (!latest || !parsed.success) return null;
  return { planId: latest.id, list: parsed.data, buy: toBuy(parsed.data, pantry.map((p) => p.name)) };
}

export async function saveGrocery(planId: string, list: GroceryList) {
  await db.mealPlan.update({ where: { id: planId }, data: { grocery: list } });
}
