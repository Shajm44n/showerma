import type { MealSlot } from "./schemas";

/**
 * Splits the day's calories and food budget across meals, so one meal can't use up the
 * whole day. Typical Indian pattern: a lighter breakfast, the main meal at lunch, a small
 * evening snack, and a moderate dinner.
 */
/** The four planned meals; extra meal times count toward the snack share. */
export type CoreSlot = "breakfast" | "lunch" | "snack" | "dinner";
export const coreSlot = (s: MealSlot): CoreSlot => (s === "mid_morning" || s === "late_night" ? "snack" : s);
/** Order meal times appear in pickers and lists. */
export const ALL_SLOTS: MealSlot[] = ["breakfast", "mid_morning", "lunch", "snack", "dinner", "late_night"];

export const SLOT_SHARE: Record<CoreSlot, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };
export const SLOT_ORDER: CoreSlot[] = ["breakfast", "lunch", "snack", "dinner"];

/** A meal not yet eaten may take at most this much more than its usual share. */
export const MAX_STRETCH = 1.25;

export interface SlotAllowance {
  slot: CoreSlot;
  /** The usual share of the day for this meal. */
  plannedCalories: number;
  plannedBudget: number | null;
  /** What this meal may still use: re-balanced from what's left today, capped per meal. */
  calories: number;
  budget: number | null;
  eatenCalories: number;
  spent: number;
  logged: boolean;
  /** "open" = not eaten yet; "ok" = eaten within its share; "over" = eaten more than its share. */
  status: "open" | "ok" | "over";
}

export function mealAllowances(input: {
  targetCalories: number;
  dailyBudget: number | null;
  meals: { slot: string; calories: number; cost?: number | null }[];
}): SlotAllowance[] {
  const by = (slot: CoreSlot) => input.meals.filter((m) => coreSlot(m.slot as MealSlot) === slot);
  const eatenTotal = input.meals.reduce((s, m) => s + m.calories, 0);
  const spentTotal = input.meals.reduce((s, m) => s + (m.cost ?? 0), 0);
  const open = SLOT_ORDER.filter((s) => by(s).length === 0);
  const openShare = open.reduce((s, x) => s + SLOT_SHARE[x], 0) || 1;
  const leftCalories = Math.max(0, input.targetCalories - eatenTotal);
  const leftBudget = input.dailyBudget === null ? null : Math.max(0, input.dailyBudget - spentTotal);

  return SLOT_ORDER.map((slot) => {
    const share = SLOT_SHARE[slot];
    const plannedCalories = Math.round(input.targetCalories * share);
    const plannedBudget = input.dailyBudget === null ? null : Math.round(input.dailyBudget * share);
    const eaten = by(slot);
    const eatenCalories = Math.round(eaten.reduce((s, m) => s + m.calories, 0));
    const spent = Math.round(eaten.reduce((s, m) => s + (m.cost ?? 0), 0));
    if (eaten.length) {
      return {
        slot,
        plannedCalories,
        plannedBudget,
        calories: Math.max(0, plannedCalories - eatenCalories),
        budget: plannedBudget === null ? null : Math.max(0, plannedBudget - spent),
        eatenCalories,
        spent,
        logged: true,
        status: eatenCalories > plannedCalories * 1.1 ? "over" : "ok",
      };
    }
    // Not eaten yet: its share of what's left today, but never more than 125% of its usual share.
    const fair = (left: number) => (left * share) / openShare;
    return {
      slot,
      plannedCalories,
      plannedBudget,
      calories: Math.round(Math.min(fair(leftCalories), plannedCalories * MAX_STRETCH)),
      budget: leftBudget === null || plannedBudget === null ? null : Math.round(Math.min(fair(leftBudget), plannedBudget * MAX_STRETCH)),
      eatenCalories: 0,
      spent: 0,
      logged: false,
      status: "open",
    };
  });
}

export const allowanceFor = (list: SlotAllowance[], slot: MealSlot) => list.find((a) => a.slot === coreSlot(slot))!;

/** The meal to plan for now, by local hour (0-23). */
export function slotForHour(hour: number): CoreSlot {
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 19) return "snack";
  return "dinner";
}
