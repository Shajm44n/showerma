import type { DeliverySuggestion } from "./schemas";

export interface BudgetStatus {
  daily: number | null;
  spentToday: number;
  /** Null when no budget is set. Never negative. */
  remaining: number | null;
  currency: string;
}

export function budgetStatus(daily: number | undefined, spentToday: number, currency: string): BudgetStatus {
  return {
    daily: daily ?? null,
    spentToday: Math.round(spentToday * 100) / 100,
    remaining: daily === undefined ? null : Math.max(0, Math.round((daily - spentToday) * 100) / 100),
    currency,
  };
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
}

export interface RankedSuggestion extends DeliverySuggestion {
  withinBudget: boolean;
  withinCalories: boolean;
  allergenWarnings: string[];
  /** Lower is better. */
  score: number;
}

/**
 * Deterministic checks and ranking for AI-proposed delivery meals: budget, remaining
 * calories, allergens, protein density and price. The AI's own ranking is not trusted.
 */
export function rankDeliverySuggestions(
  suggestions: DeliverySuggestion[],
  opts: { remainingBudget: number | null; remainingCalories: number; allergies: string[] },
): RankedSuggestion[] {
  const allergens = opts.allergies.map((a) => a.trim().toLowerCase()).filter(Boolean);
  const ranked = suggestions.map((s) => {
    const text = `${s.restaurant} ${s.dishes.map((d) => d.name).join(" ")}`.toLowerCase();
    const allergenWarnings = allergens.filter((a) => text.includes(a));
    const withinBudget = opts.remainingBudget === null || s.totalPrice <= opts.remainingBudget;
    const withinCalories = s.estimatedCalories <= Math.max(opts.remainingCalories, 0) * 1.1 + 50;
    const proteinPer100kcal = s.estimatedCalories > 0 ? (s.estimatedProteinG * 100) / s.estimatedCalories : 0;
    const pricePenalty = opts.remainingBudget ? s.totalPrice / opts.remainingBudget : 0;
    const score =
      (withinBudget ? 0 : 100) +
      (withinCalories ? 0 : 50) +
      allergenWarnings.length * 1000 +
      pricePenalty * 10 -
      proteinPer100kcal * 2;
    return { ...s, withinBudget, withinCalories, allergenWarnings, score: Math.round(score * 100) / 100 };
  });
  return ranked.sort((a, b) => a.score - b.score);
}
