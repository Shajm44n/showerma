import type { ActivityLevel, Profile, Sex } from "./schemas";

/** kcal stored in ~1 kg of body weight change (commonly used approximation). */
export const KCAL_PER_KG = 7700;

/** Safety rails for weight change. Never planned faster than these. */
export const MAX_LOSS_KG_PER_WEEK = 1.0;
export const DEFAULT_LOSS_KG_PER_WEEK = 0.5;
export const MAX_GAIN_KG_PER_WEEK = 0.5;
export const DEFAULT_GAIN_KG_PER_WEEK = 0.25;

/** Minimum daily intake we will ever plan, without medical supervision. */
export const CALORIE_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const round = (n: number, dp = 0) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return round(weightKg / (m * m), 1);
}

export type BmiCategory = "underweight" | "normal" | "overweight" | "obese";

/**
 * BMI category. `asianCutoffs` applies the lower WHO Asia-Pacific cut-offs
 * (overweight ≥ 23, obese ≥ 25), which are commonly used for South and East Asian adults.
 */
export function bmiCategory(value: number, opts: { asianCutoffs?: boolean } = {}): BmiCategory {
  const [over, obese] = opts.asianCutoffs ? [23, 25] : [25, 30];
  if (value < 18.5) return "underweight";
  if (value < over) return "normal";
  if (value < obese) return "overweight";
  return "obese";
}

const ASIAN_COUNTRIES = new Set(
  [
    "india", "pakistan", "bangladesh", "sri lanka", "nepal", "bhutan", "maldives",
    "china", "japan", "korea", "south korea", "taiwan", "hong kong", "singapore",
    "malaysia", "indonesia", "thailand", "vietnam", "philippines", "myanmar",
    "cambodia", "laos",
  ],
);

export function usesAsianBmiCutoffs(country: string): boolean {
  return ASIAN_COUNTRIES.has(country.trim().toLowerCase());
}

/** Basal metabolic rate, Mifflin-St Jeor. */
export function bmr(p: Pick<Profile, "sex" | "weightKg" | "heightCm" | "age">): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return round(p.sex === "male" ? base + 5 : base - 161);
}

/** Total daily energy expenditure. */
export function tdee(
  p: Pick<Profile, "sex" | "weightKg" | "heightCm" | "age" | "activityLevel">,
): number {
  return round(bmr(p) * ACTIVITY_FACTOR[p.activityLevel]);
}

export interface CalorieTarget {
  /** Daily kcal to aim for. */
  calories: number;
  tdee: number;
  /** Planned weekly change in kg (negative = loss). */
  weeklyChangeKg: number;
  /** Estimated weeks to reach the target weight at that rate, if one is set. */
  weeksToGoal: number | null;
  /** Human-readable notes about safety adjustments. */
  notes: string[];
}

/**
 * Safe daily calorie target for the user's goal.
 *
 * The rate is derived from the target date when one is given, but always clamped to the
 * safe maximum, and the result never goes below the calorie floor.
 */
export function calorieTarget(p: Profile, today: Date = new Date()): CalorieTarget {
  const expenditure = tdee(p);
  const notes: string[] = [];
  const { goal } = p;

  if (goal.type === "maintain") {
    return { calories: expenditure, tdee: expenditure, weeklyChangeKg: 0, weeksToGoal: null, notes };
  }

  const direction = goal.type === "lose" ? -1 : 1;
  const maxRate = goal.type === "lose" ? MAX_LOSS_KG_PER_WEEK : MAX_GAIN_KG_PER_WEEK;
  let rate = goal.type === "lose" ? DEFAULT_LOSS_KG_PER_WEEK : DEFAULT_GAIN_KG_PER_WEEK;

  const diffKg =
    goal.targetWeightKg !== undefined ? round(goal.targetWeightKg - p.weightKg, 1) : null;

  if (diffKg !== null && Math.sign(diffKg) !== direction && diffKg !== 0) {
    notes.push(
      `Target weight ${goal.targetWeightKg} kg does not match a "${goal.type}" goal; using the default rate.`,
    );
  } else if (diffKg !== null && goal.targetDate) {
    const weeks = (Date.parse(goal.targetDate) - today.getTime()) / (7 * 24 * 3600 * 1000);
    if (weeks > 0) {
      const needed = Math.abs(diffKg) / weeks;
      if (needed > maxRate) {
        notes.push(
          `Reaching ${goal.targetWeightKg} kg by ${goal.targetDate} would need ${round(needed, 2)} kg/week; capped at a safer ${maxRate} kg/week.`,
        );
        rate = maxRate;
      } else {
        rate = Math.max(needed, 0.1);
      }
    }
  }

  let calories = expenditure + (direction * rate * KCAL_PER_KG) / 7;
  const floor = CALORIE_FLOOR[p.sex];
  if (calories < floor) {
    notes.push(`Raised to the ${floor} kcal/day minimum; the goal will take longer.`);
    calories = floor;
    rate = Math.max(0, ((expenditure - floor) * 7) / KCAL_PER_KG);
  }

  const weeklyChangeKg = round(direction * rate, 2);
  const weeksToGoal =
    diffKg !== null && rate > 0 && Math.sign(diffKg) === direction
      ? Math.ceil(Math.abs(diffKg) / rate)
      : null;

  return { calories: round(calories / 10) * 10, tdee: expenditure, weeklyChangeKg, weeksToGoal, notes };
}
