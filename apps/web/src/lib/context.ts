import {
  bmi,
  budgetStatus,
  localDate,
  formatMoney,
  type BudgetStatus,
  bmiCategory,
  calorieTarget,
  CONSTRAINT_GUIDANCE,
  dailyProgress,
  LabMarkerSchema,
  macroTargets,
  MealPlanSchema,
  summarizeLabs,
  sumNutrients,
  usesAsianBmiCutoffs,
  type LabSummary,
  type MacroTargets,
  type MealPlan,
  type Profile,
} from "@fiteat/core";
import { z } from "zod";
import { db } from "./db";
import { getProfile } from "./user";

export interface UserContext {
  profile: Profile;
  bmi: number;
  bmiCategory: string;
  target: ReturnType<typeof calorieTarget>;
  macros: MacroTargets;
  labs: LabSummary | null;
  labsTakenOn: string | null;
  plan: MealPlan | null;
  today: {
    meals: { slot: string; title: string; calories: number }[];
    progress: ReturnType<typeof dailyProgress>;
  };
  weights: { date: string; weightKg: number }[];
  budget: BudgetStatus;
}

/** The user's time zone (from their device at onboarding), else DEFAULT_TIMEZONE, else India. */
export function userTimeZone(p: { timezone?: string } | null | undefined): string {
  return p?.timezone || process.env.DEFAULT_TIMEZONE || "Asia/Kolkata";
}

/** Today's date (YYYY-MM-DD) in the user's time zone. */
export function todayLocal(p: { timezone?: string } | null | undefined): string {
  return localDate(new Date(), userTimeZone(p));
}

/** Everything the app (and the AI) needs to personalise advice for a user. */
export async function buildUserContext(userId: string): Promise<UserContext | null> {
  const profile = await getProfile(userId);
  if (!profile) return null;

  const tz = userTimeZone(profile);
  const today = localDate(new Date(), tz);
  const [latestLab, latestPlan, recentMeals, weights] = await Promise.all([
    db.labReport.findFirst({ where: { userId, confirmed: true }, orderBy: { createdAt: "desc" } }),
    db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    // Last ~36 h, then filtered to "today" in the user's own time zone.
    db.meal.findMany({ where: { userId, eatenAt: { gte: new Date(new Date().getTime() - 36 * 3600 * 1000) } }, orderBy: { eatenAt: "asc" } }),
    db.weightEntry.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 30 }),
  ]);

  const meals = recentMeals.filter((m) => localDate(m.eatenAt, tz) === today);

  // Use the latest logged weight if there is one.
  const currentWeight = weights[0]?.weightKg ?? profile.weightKg;
  const p: Profile = { ...profile, weightKg: currentWeight };

  const markers = z.array(LabMarkerSchema).safeParse(latestLab?.markers);
  const labs = markers.success ? summarizeLabs(markers.data, p.sex) : null;
  const target = calorieTarget(p);
  const macros = macroTargets(p, target.calories, labs?.constraints ?? []);
  const plan = MealPlanSchema.safeParse(latestPlan?.plan);
  const value = bmi(p.weightKg, p.heightCm);

  return {
    profile: p,
    bmi: value,
    bmiCategory: bmiCategory(value, { asianCutoffs: usesAsianBmiCutoffs(p.country) }),
    target,
    macros,
    labs,
    labsTakenOn: latestLab?.takenOn ?? null,
    plan: plan.success ? plan.data : null,
    today: {
      meals: meals.map((m) => ({ slot: m.slot, title: m.title, calories: Math.round(m.calories) })),
      progress: dailyProgress(sumNutrients(meals), macros),
    },
    weights: weights.map((w) => ({ date: w.date.toISOString().slice(0, 10), weightKg: w.weightKg })).reverse(),
    budget: budgetStatus(p.dailyBudget, meals.reduce((sum, m) => sum + (m.cost ?? 0), 0), p.currency),
  };
}

/** Compact, deterministic text summary of the user for AI prompts. */
export function contextToPrompt(ctx: UserContext): string {
  const p = ctx.profile;
  const lines = [
    `Name: ${p.name}. ${p.sex}, ${p.age} y, ${p.heightCm} cm, ${p.weightKg} kg, BMI ${ctx.bmi} (${ctx.bmiCategory}). Activity: ${p.activityLevel}.`,
    `Location: ${[p.region, p.country].filter(Boolean).join(", ")}. Cuisines: ${p.cuisines.join(", ") || "local"}. Diet: ${p.dietType}.`,
    `Allergies: ${p.allergies.join(", ") || "none"}. Dislikes: ${p.dislikes.join(", ") || "none"}. Conditions: ${p.conditions.join(", ") || "none reported"}.`,
    `Goal: ${p.goal.type}${p.goal.targetWeightKg ? ` to ${p.goal.targetWeightKg} kg` : ""}${p.goal.targetDate ? ` by ${p.goal.targetDate}` : ""}.`,
    `Daily target (computed, do not change): ${ctx.macros.calories} kcal, protein ${ctx.macros.proteinG} g, carbs ${ctx.macros.carbsG} g, fat ${ctx.macros.fatG} g, fibre ${ctx.macros.fiberG} g. Planned change ${ctx.target.weeklyChangeKg} kg/week.`,
  ];
  if (ctx.target.notes.length) lines.push(`Target notes: ${ctx.target.notes.join(" ")}`);
  const b = ctx.budget;
  lines.push(
    b.daily === null
      ? `Food budget: not set (currency ${b.currency}).`
      : `Daily food budget: ${formatMoney(b.daily, b.currency)}; spent today ${formatMoney(b.spentToday, b.currency)}; remaining ${formatMoney(b.remaining ?? 0, b.currency)}.`,
  );
  if (ctx.labs) {
    const abnormal = ctx.labs.flags.filter((f) => f.status !== "normal");
    lines.push(
      `Blood report${ctx.labsTakenOn ? ` (${ctx.labsTakenOn})` : ""}: ` +
        (abnormal.length
          ? abnormal.map((f) => `${f.name} ${f.value} ${f.unit} (${f.status})`).join("; ")
          : "all interpreted markers in the usual range") +
        ".",
    );
    if (ctx.labs.constraints.length) {
      lines.push("Dietary constraints from labs (must follow):");
      for (const c of ctx.labs.constraints) lines.push(`- ${CONSTRAINT_GUIDANCE[c]}`);
    }
    if (ctx.labs.needsDoctor) lines.push("Some values need a doctor's review; remind the user gently, do not diagnose.");
  } else {
    lines.push("No confirmed blood report yet.");
  }
  if (ctx.weights.length > 1) {
    const first = ctx.weights[0]!;
    const last = ctx.weights[ctx.weights.length - 1]!;
    lines.push(`Weight trend: ${first.weightKg} kg (${first.date}) to ${last.weightKg} kg (${last.date}).`);
  }
  const eaten = ctx.today.progress.find((x) => x.key === "calories");
  lines.push(
    `Today so far: ${ctx.today.meals.map((m) => `${m.slot}: ${m.title} (${m.calories} kcal)`).join("; ") || "nothing logged"}. Total ${eaten?.eaten ?? 0}/${ctx.macros.calories} kcal.`,
  );
  return lines.join("\n");
}
