import { describe, expect, it } from "vitest";
import { libraryPlan } from "./libraryPlan";
import { MealPlanSchema } from "./schemas";

describe("libraryPlan (no-AI fallback)", () => {
  it("makes a valid 7-day plan near the target", () => {
    const plan = MealPlanSchema.parse(libraryPlan({ targetCalories: 1800, dietType: "omnivore", allergies: [] }));
    expect(plan.days).toHaveLength(7);
    for (const d of plan.days) {
      expect(d.meals.map((m) => m.slot)).toEqual(["breakfast", "lunch", "snack", "dinner"]);
      const kcal = d.meals.reduce((s, m) => s + m.calories, 0);
      expect(Math.abs(kcal - 1800) / 1800).toBeLessThan(0.25);
    }
    expect(new Set(plan.days.map((d) => d.meals[0]!.dish)).size).toBeGreaterThan(3);
  });

  it("respects vegetarian diets and allergies", () => {
    const plan = libraryPlan({ targetCalories: 1600, dietType: "vegetarian", allergies: ["chana"] });
    const all = plan.days.flatMap((d) => d.meals.map((m) => m.dish.toLowerCase())).join(" | ");
    expect(all).not.toMatch(/fish|chicken|egg|meen|prawn/);
    expect(all).not.toMatch(/kadala/); // kadala = black chana
  });

  it("vegan plans skip dairy", () => {
    const all = libraryPlan({ targetCalories: 1600, dietType: "vegan", allergies: [] }).days.flatMap((d) => d.meals.map((m) => m.dish)).join(" ");
    expect(all).not.toMatch(/Curd|Buttermilk|Oats porridge/);
  });
});
