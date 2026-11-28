import {
  SLOT_ORDER,
  slotForHour,
  type MealSlot,
  mealAllowances,
  type SlotAllowance,
  bmi,
  activityBonus,
  budgetStatus,
  localDate,
  nextLabDue,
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
  /** When the next blood test is due (3 months if anything is out of range, else 6). */
  labNextDue: string | null;
  /** Exercise logged today and the extra calories allowed for it. */
  activity: { minutes: number; burned: number; bonus: number };
  /** Local date YYYY-MM-DD in the user's time zone. */
  todayDate: string;
  plan: MealPlan | null;
  today: {
    meals: { id: string; slot: string; title: string; calories: number; cost: number | null }[];
    progress: ReturnType<typeof dailyProgress>;
  };
  weights: { date: string; weightKg: number }[];
  budget: BudgetStatus;
  /** Today's calories and budget split per meal, so one meal can't use up the whole day. */
  allowances: SlotAllowance[];
}

/** The user's time zone (from their device at onboarding), else DEFAULT_TIMEZONE, else India. */
export function userTimeZone(p: { timezone?: string } | null | undefined): string {
  return p?.timezone || process.env.DEFAULT_TIMEZONE || "Asia/Kolkata";
}

/** The meal to plan for now: by the user's local time, moving on if that meal is already eaten. */
export function nextMealSlot(ctx: UserContext): MealSlot {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: userTimeZone(ctx.profile) }));
  const order = SLOT_ORDER;
  const now = order.indexOf(slotForHour(hour));
  return order.slice(now).find((s) => !ctx.allowances.find((a) => a.slot === s)?.logged) ?? order[now]!;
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
  const [latestLab, latestPlan, recentMeals, weights, activities] = await Promise.all([
    db.labReport.findFirst({ where: { userId, confirmed: true }, orderBy: { createdAt: "desc" } }),
    db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    // Last ~36 h, then filtered to "today" in the user's own time zone.
    db.meal.findMany({ where: { userId, eatenAt: { gte: new Date(new Date().getTime() - 36 * 3600 * 1000) } }, orderBy: { eatenAt: "asc" } }),
    db.weightEntry.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 30 }),
    db.activity.findMany({ where: { userId, date: new Date(`${today}T00:00:00Z`) } }),
  ]);

  const meals = recentMeals.filter((m) => localDate(m.eatenAt, tz) === today);

  // Use the latest logged weight if there is one.
  const currentWeight = weights[0]?.weightKg ?? profile.weightKg;
  const p: Profile = { ...profile, weightKg: currentWeight };

  const markers = z.array(LabMarkerSchema).safeParse(latestLab?.markers);
  const labs = markers.success ? summarizeLabs(markers.data, p.sex) : null;
  const target = calorieTarget(p);
  const burned = activities.reduce((sum, a) => sum + a.kcal, 0);
  const bonus = activityBonus(burned);
  const macros = macroTargets(p, target.calories + bonus, labs?.constraints ?? []);
  const labDate = latestLab ? (latestLab.takenOn?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? latestLab.createdAt.toISOString().slice(0, 10)) : null;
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
    labNextDue: labDate ? nextLabDue(labDate, Boolean(labs?.flags.some((f) => f.status !== "normal"))) : null,
    activity: { minutes: activities.reduce((sum, a) => sum + a.minutes, 0), burned: Math.round(burned), bonus },
    todayDate: today,
    plan: plan.success ? plan.data : null,
    today: {
      meals: meals.map((m) => ({ id: m.id, slot: m.slot, title: m.title, calories: Math.round(m.calories), cost: m.cost })),
      progress: dailyProgress(sumNutrients(meals), macros),
    },
    weights: weights.map((w) => ({ date: w.date.toISOString().slice(0, 10), weightKg: w.weightKg })).reverse(),
    budget: budgetStatus(p.dailyBudget, meals.reduce((sum, m) => sum + (m.cost ?? 0), 0), p.currency),
    allowances: mealAllowances({ targetCalories: macros.calories, dailyBudget: p.dailyBudget ?? null, meals }),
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
  if (ctx.activity.minutes > 0) lines.push(`Exercise today: ${ctx.activity.minutes} min, about ${ctx.activity.burned} kcal; ${ctx.activity.bonus} kcal added to today's target.`);
  if (p.onGlp1) lines.push("The user takes a GLP-1 medicine (e.g. semaglutide) prescribed by their doctor: favour protein-first, smaller, gentle, low-fat meals; never suggest eating below target; never comment on the dose.");
  if (p.language === "ml") lines.push("Reply in simple Malayalam (Malayalam script), keeping dish names familiar.");
  const b = ctx.budget;
  lines.push(
    b.daily === null
      ? `Food budget: not set (currency ${b.currency}).`
      : `Daily food budget: ${formatMoney(b.daily, b.currency)}; spent today ${formatMoney(b.spentToday, b.currency)}; remaining ${formatMoney(b.remaining ?? 0, b.currency)}.`,
  );
  lines.push(
    "Per-meal allowance today (never use the whole day's calories or budget on one meal): " +
      ctx.allowances
        .map((a) =>
          a.logged
            ? `${a.slot}: eaten ${a.eatenCalories} of ~${a.plannedCalories} kcal${a.plannedBudget !== null ? `, spent ${formatMoney(a.spent, b.currency)} of ~${formatMoney(a.plannedBudget, b.currency)}` : ""}`
            : `${a.slot}: up to ~${a.calories} kcal${a.budget !== null ? ` and ~${formatMoney(a.budget, b.currency)}` : ""}`,
        )
        .join("; ") +
      ".",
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
