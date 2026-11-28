import { MealSlot, rankDeliverySuggestions } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { connectDelivery, DeliveryNotConnectedError } from "@/lib/delivery/client";
import { isDeliveryProvider } from "@/lib/delivery/config";
import { getUserId } from "@/lib/user";

const Body = z.object({
  provider: z.string(),
  slot: MealSlot,
  craving: z.string().max(200).optional(),
});

/** Searches the delivery app (read-only) and returns meals ranked for budget, calories and health. */
export const POST = route(async (req: Request) => {
  const body = Body.parse(await req.json());
  if (!isDeliveryProvider(body.provider)) return jsonError(400, "Unknown delivery app");
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");

  let tools;
  try {
    tools = await connectDelivery(userId, body.provider, new URL(req.url).origin);
  } catch (err) {
    if (err instanceof DeliveryNotConnectedError) return jsonError(409, err.message);
    throw err;
  }
  try {
    const result = await getAI().suggestDelivery(ctx, tools, { slot: body.slot, craving: body.craving || undefined });
    const calories = ctx.today.progress.find((p) => p.key === "calories");
    const ranked = rankDeliverySuggestions(result.suggestions, {
      remainingBudget: ctx.budget.remaining,
      remainingCalories: (calories?.target ?? 0) - (calories?.eaten ?? 0),
      allergies: ctx.profile.allergies,
    });
    return NextResponse.json({ suggestions: ranked, notes: result.notes, budget: ctx.budget });
  } finally {
    await tools.close().catch(() => {});
  }
});

/** Several AI + delivery-app round trips on free models (Vercel allows up to 300 s). */
export const maxDuration = 300;
