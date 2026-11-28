import { allowanceFor, MealSlot, rankDeliverySuggestions } from "@fiteat/core";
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
    // Rank against this meal's share of the day, not everything that's left.
    const allowance = allowanceFor(ctx.allowances, body.slot);
    const ranked = rankDeliverySuggestions(result.suggestions, {
      remainingBudget: allowance.budget,
      remainingCalories: allowance.calories,
      allergies: ctx.profile.allergies,
    });
    return NextResponse.json({ suggestions: ranked, notes: result.notes, budget: ctx.budget, allowance });
  } finally {
    await tools.close().catch(() => {});
  }
});

/** Several AI + delivery-app round trips on free models (Vercel allows up to 300 s). */
export const maxDuration = 300;
