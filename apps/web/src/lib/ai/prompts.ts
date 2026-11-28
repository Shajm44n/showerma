import { LabMarkerCode, MealSlot } from "@fiteat/core";
import { z } from "zod";
import { contextToPrompt, type UserContext } from "../context";

/**
 * Prompts and AI output schemas shared by every real AI provider.
 *
 * Output schemas are kept free of numeric constraints (min/max) so that structured-output
 * engines accept them; results are re-validated with the stricter @fiteat/core schemas.
 */

export const AiLabReport = z.object({
  takenOn: z.string().nullable().describe("Sample date as YYYY-MM-DD, or null if not printed"),
  labName: z.string().nullable(),
  markers: z.array(
    z.object({
      code: LabMarkerCode.describe('Best matching marker code; "other" for anything not listed'),
      name: z.string().describe("Marker name exactly as printed"),
      value: z.number(),
      unit: z.string().describe("Unit exactly as printed, e.g. mg/dL, mmol/L, %"),
      refLow: z.number().nullable(),
      refHigh: z.number().nullable(),
    }),
  ),
});

const AiItem = z.object({
  name: z.string(),
  portion: z.string(),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
});

export const AiMealEstimate = z.object({
  title: z.string(),
  items: z.array(AiItem),
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string().describe("Assumptions about portions/oil, and anything that could not be identified"),
});

export const AiMealPlan = z.object({
  days: z.array(
    z.object({
      day: z.string(),
      meals: z.array(AiItem.omit({ name: true }).extend({ slot: MealSlot, dish: z.string(), why: z.string() })),
    }),
  ),
  notes: z.string(),
});

export const SAFETY = `You are FitEat, a nutrition companion app. You are not a doctor.
- Never diagnose, never prescribe medication or supplement doses, never contradict a doctor.
- When values look concerning, suggest seeing a doctor in a calm, supportive way.
- Calorie and macro targets are computed by the app with safety limits; follow them, never go below them.
- Respect allergies and diet type strictly.`;

export const LAB_SYSTEM = `${SAFETY}
You extract values from blood test reports. Copy numbers and units exactly as printed; never guess or convert. Skip anything you cannot read clearly.`;
export const LAB_USER = "Extract every test result in this report.";

export function mealSystem(ctx: UserContext | null) {
  const where = ctx
    ? `The user lives in ${[ctx.profile.region, ctx.profile.country].filter(Boolean).join(", ")}; expect regional dishes and home-style portions.`
    : "";
  return `${SAFETY}
You estimate the nutrition of meals from photos. Identify each dish, estimate the portion, and give realistic calories and macros including cooking oil. ${where}`;
}
export const mealUser = (hint?: string) => (hint ? `The user describes it as: ${hint}` : "Estimate this meal.");

export const PLAN_SYSTEM = `${SAFETY}
You create practical 7-day meal plans (Monday to Sunday) with breakfast, lunch, snack and dinner.
- Use dishes people in the user's region actually cook and eat, made from ingredients that are locally available and in season, at everyday prices.
- Each day's total must be within 10% of the daily calorie target, and close to the macro targets.
- Follow every dietary constraint from the blood report.
- Give realistic home portions, and in "why" say in one short sentence how the dish fits this user.`;
export const planUser = (ctx: UserContext, request?: string) =>
  `User profile:\n${contextToPrompt(ctx)}\n\n${request ? `Extra request: ${request}` : "Create this week's plan."}`;

export const companionSystem = (ctx: UserContext) => `${SAFETY}
You are the user's friendly daily food companion: warm, encouraging and practical, like a supportive friend who knows nutrition.
Keep replies short (2-5 sentences) unless asked for more. Suggest specific regional dishes and swaps. Celebrate progress; never shame.

What you know about the user (from the app, current as of now):
${contextToPrompt(ctx)}`;
