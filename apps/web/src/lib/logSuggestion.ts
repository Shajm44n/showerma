import type { DeliverySuggestion, MealSlot } from "@fiteat/core";
import { send } from "./fetcher";

/** Client helper: logs an ordered delivery suggestion as a meal (with its cost). */
export function logSuggestion(s: DeliverySuggestion, slot: MealSlot) {
  return send("/api/meals", {
    slot,
    title: `${s.dishes.map((d) => (d.quantity > 1 ? `${d.quantity}× ${d.name}` : d.name)).join(", ")} (${s.restaurant})`,
    items: [
      {
        name: s.dishes.map((d) => d.name).join(", "),
        portion: "as ordered",
        calories: s.estimatedCalories,
        proteinG: s.estimatedProteinG,
        carbsG: s.estimatedCarbsG,
        fatG: s.estimatedFatG,
      },
    ],
    cost: s.totalPrice,
  });
}
