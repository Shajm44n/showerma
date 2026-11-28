import { describe, expect, it } from "vitest";
import { budgetStatus, formatMoney, rankDeliverySuggestions, type DeliverySuggestion } from "./index";

const s = (over: Partial<DeliverySuggestion>): DeliverySuggestion => ({
  restaurant: "R",
  dishes: [{ name: "Dish", quantity: 1, price: 100 }],
  totalPrice: 150,
  estimatedCalories: 500,
  estimatedProteinG: 20,
  estimatedCarbsG: 60,
  estimatedFatG: 15,
  deliveryTimeMin: 30,
  rating: 4.2,
  area: null,
  why: "",
  cautions: "",
  ...over,
});

describe("budget", () => {
  it("computes remaining budget, never negative", () => {
    expect(budgetStatus(400, 150, "INR")).toMatchObject({ remaining: 250 });
    expect(budgetStatus(400, 500, "INR").remaining).toBe(0);
    expect(budgetStatus(undefined, 100, "INR").remaining).toBeNull();
  });

  it("formats money", () => {
    expect(formatMoney(250, "INR")).toContain("250");
    expect(formatMoney(5, "XXQ")).toContain("5");
  });

  it("ranks in-budget, in-calorie, allergen-free, protein-dense meals first", () => {
    const ranked = rankDeliverySuggestions(
      [
        s({ restaurant: "Too pricey", totalPrice: 400 }),
        s({ restaurant: "Peanut place", dishes: [{ name: "Peanut noodles", quantity: 1, price: 120 }] }),
        s({ restaurant: "Lean grill", estimatedProteinG: 40, totalPrice: 200 }),
        s({ restaurant: "Huge thali", estimatedCalories: 1400 }),
        s({ restaurant: "Okay meal" }),
      ],
      { remainingBudget: 250, remainingCalories: 700, allergies: ["peanut"] },
    );
    expect(ranked.map((r) => r.restaurant)).toEqual(["Lean grill", "Okay meal", "Huge thali", "Too pricey", "Peanut place"]);
    expect(ranked.find((r) => r.restaurant === "Too pricey")?.withinBudget).toBe(false);
    expect(ranked.find((r) => r.restaurant === "Huge thali")?.withinCalories).toBe(false);
    expect(ranked.at(-1)?.allergenWarnings).toEqual(["peanut"]);
  });

  it("treats no budget as unlimited", () => {
    const [r] = rankDeliverySuggestions([s({ totalPrice: 9999 })], { remainingBudget: null, remainingCalories: 800, allergies: [] });
    expect(r?.withinBudget).toBe(true);
  });
});
