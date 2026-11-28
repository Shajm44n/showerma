import { MealSlot, RecipeSchema, type Recipe } from "@fiteat/core";
import { z } from "zod";
import { getAI } from "./ai";
import type { UserContext } from "./context";
import { db } from "./db";

export const RecipeRequestSchema = z.object({
  dish: z.string().trim().min(2).max(120),
  slot: MealSlot,
  portion: z.string().trim().min(1).max(120),
  calories: z.coerce.number().min(50).max(2500),
  proteinG: z.coerce.number().min(0).max(200),
});
export type RecipeRequestInput = z.infer<typeof RecipeRequestSchema>;

/** Same dish at a similar calorie level reuses the cached recipe (saves AI calls). */
export const recipeKey = (r: RecipeRequestInput) => `${r.dish.trim().toLowerCase()}|${Math.round(r.calories / 50) * 50}`;

export async function cachedRecipe(userId: string, req: RecipeRequestInput, lang: string): Promise<Recipe | null> {
  const row = await db.recipe.findUnique({ where: { userId_dishKey_lang: { userId, dishKey: recipeKey(req), lang } } });
  const parsed = RecipeSchema.safeParse(row?.data);
  return parsed.success ? parsed.data : null;
}

export async function getOrCreateRecipe(userId: string, ctx: UserContext, req: RecipeRequestInput): Promise<Recipe> {
  const lang = ctx.profile.language;
  const hit = await cachedRecipe(userId, req, lang);
  if (hit) return hit;
  const recipe = await getAI().recipe(ctx, req);
  const dishKey = recipeKey(req);
  await db.recipe.upsert({
    where: { userId_dishKey_lang: { userId, dishKey, lang } },
    create: { userId, dishKey, lang, data: recipe },
    update: { data: recipe, createdAt: new Date() },
  });
  return recipe;
}

/** Query string for the cook page of a planned meal. */
export const cookHref = (m: RecipeRequestInput) =>
  `/recipes/cook?${new URLSearchParams({ dish: m.dish, slot: m.slot, portion: m.portion, calories: String(Math.round(m.calories)), proteinG: String(Math.round(m.proteinG)) })}`;
