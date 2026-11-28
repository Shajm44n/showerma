import { validatePlan } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Body = z.object({ request: z.string().max(500).optional() });

export const POST = route(async (req: Request) => {
  const { request } = Body.parse(await req.json().catch(() => ({})));
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");

  const plan = await getAI().generatePlan(ctx, request);
  const issues = validatePlan(plan, { targetCalories: ctx.macros.calories, allergies: ctx.profile.allergies });
  const saved = await db.mealPlan.create({
    data: { userId, targetCalories: ctx.macros.calories, plan, issues: issues as unknown as object[] },
  });
  return NextResponse.json({ id: saved.id, plan, issues });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
