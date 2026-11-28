import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { getOrCreateRecipe, RecipeRequestSchema } from "@/lib/recipes";
import { getUserId } from "@/lib/user";

/** A healthy home recipe for a planned dish (cached per user, dish and language). */
export const POST = route(async (req: Request) => {
  const body = RecipeRequestSchema.parse(await req.json());
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");
  return NextResponse.json(await getOrCreateRecipe(userId, ctx, body));
});

export const maxDuration = 300;
