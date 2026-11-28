import type { DietConstraint } from "./labs";
import type { MealPlan, Nutrients, Profile } from "./schemas";

export interface MacroTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

/**
 * Daily macro targets for a calorie goal.
 * Protein is set per kg of body weight (lower when kidney markers are raised),
 * fat at ~28% of energy, carbohydrate fills the rest (lower for low-GI plans).
 */
export function macroTargets(
  p: Pick<Profile, "weightKg" | "goal"> & { onGlp1?: boolean },
  calories: number,
  constraints: DietConstraint[] = [],
): MacroTargets {
  let proteinPerKg = p.goal.type === "maintain" ? 1.0 : 1.4;
  // GLP-1 medicines cut appetite; extra protein helps keep muscle while losing weight.
  if (p.onGlp1) proteinPerKg = 1.6;
  if (constraints.includes("moderate_protein")) proteinPerKg = 0.8;
  // Cap protein at 30% of calories (35% on GLP-1) for very heavy users.
  const proteinG = Math.min(proteinPerKg * p.weightKg, (calories * (p.onGlp1 ? 0.35 : 0.3)) / 4);

  const fatShare = constraints.includes("low_gi") ? 0.32 : 0.28;
  const fatG = (calories * fatShare) / 9;
  const carbsG = Math.max(0, (calories - proteinG * 4 - fatG * 9) / 4);
  const fiberG = Math.round((calories / 1000) * 14); // 14 g per 1000 kcal

  return {
    calories: Math.round(calories),
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    fiberG,
  };
}

export const ZERO_NUTRIENTS: Required<Nutrients> = {
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  fiberG: 0,
};

export function sumNutrients(items: Nutrients[]): Required<Nutrients> {
  return items.reduce<Required<Nutrients>>(
    (acc, n) => ({
      calories: acc.calories + n.calories,
      proteinG: acc.proteinG + n.proteinG,
      carbsG: acc.carbsG + n.carbsG,
      fatG: acc.fatG + n.fatG,
      fiberG: acc.fiberG + (n.fiberG ?? 0),
    }),
    { ...ZERO_NUTRIENTS },
  );
}

/** Calories from macros (4/4/9). Useful for sanity-checking AI estimates. */
export function caloriesFromMacros(n: Pick<Nutrients, "proteinG" | "carbsG" | "fatG">): number {
  return Math.round(n.proteinG * 4 + n.carbsG * 4 + n.fatG * 9);
}

export interface Progress {
  key: keyof MacroTargets;
  eaten: number;
  target: number;
  /** 0..n, 1 = on target. */
  ratio: number;
}

export function dailyProgress(eaten: Required<Nutrients>, target: MacroTargets): Progress[] {
  return (Object.keys(target) as (keyof MacroTargets)[]).map((key) => ({
    key,
    eaten: Math.round(eaten[key]),
    target: target[key],
    ratio: target[key] > 0 ? eaten[key] / target[key] : 0,
  }));
}

export interface PlanIssue {
  day: string;
  message: string;
}

/**
 * Deterministic checks on an AI-generated plan, so unsafe or off-target output is caught
 * even if the model ignores instructions.
 */
export function validatePlan(
  plan: MealPlan,
  opts: { targetCalories: number; allergies: string[]; tolerance?: number },
): PlanIssue[] {
  const tol = opts.tolerance ?? 0.15;
  const allergens = opts.allergies.map((a) => a.trim().toLowerCase()).filter(Boolean);
  const issues: PlanIssue[] = [];

  for (const day of plan.days) {
    const total = sumNutrients(day.meals).calories;
    const diff = (total - opts.targetCalories) / opts.targetCalories;
    if (Math.abs(diff) > tol) {
      issues.push({
        day: day.day,
        message: `Day total ${Math.round(total)} kcal is ${Math.round(diff * 100)}% from the ${opts.targetCalories} kcal target.`,
      });
    }
    for (const meal of day.meals) {
      const text = `${meal.dish} ${meal.portion}`.toLowerCase();
      for (const a of allergens) {
        if (text.includes(a)) {
          issues.push({ day: day.day, message: `"${meal.dish}" may contain allergen "${a}".` });
        }
      }
    }
  }
  return issues;
}
