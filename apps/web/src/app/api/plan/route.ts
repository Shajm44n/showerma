import { libraryPlan, validatePlan } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Give the AI this long before falling back to the library plan (Vercel stops requests at 300 s). */
const AI_PLAN_TIMEOUT_MS = 120_000;

const Body = z.object({ request: z.string().max(500).optional() });

export const POST = route(async (req: Request) => {
  const { request } = Body.parse(await req.json().catch(() => ({})));
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");

  // The AI plan is preferred; if the AI is unavailable or fails, build one from the Kerala food library.
  let plan;
  let source: "ai" | "library" = "ai";
  try {
    plan = await Promise.race([
      getAI().generatePlan(ctx, request),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI plan timed out")), AI_PLAN_TIMEOUT_MS)),
    ]);
  } catch (err) {
    console.error("[plan] AI plan failed, using library plan:", err instanceof Error ? err.message : err);
    source = "library";
    plan = libraryPlan({
      targetCalories: ctx.macros.calories,
      dietType: ctx.profile.dietType,
      allergies: ctx.profile.allergies,
      lowGi: ctx.labs?.constraints.includes("low_gi"),
    });
  }
  const issues = validatePlan(plan, { targetCalories: ctx.macros.calories, allergies: ctx.profile.allergies });
  const saved = await db.mealPlan.create({
    data: { userId, targetCalories: ctx.macros.calories, plan, issues: issues as unknown as object[] },
  });
  return NextResponse.json({ id: saved.id, plan, issues, source });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
