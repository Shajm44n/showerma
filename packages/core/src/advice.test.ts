import { describe, expect, it } from "vitest";
import { FoodAdviceSchema, rankAdvice, type FoodOption } from "./advice";

const opt = (o: Partial<FoodOption>): FoodOption => ({ name: "Dish", source: null, price: null, calories: 400, proteinG: 15, verdict: "good", why: "", tweak: null, ...o });

describe("rankAdvice", () => {
  it("sorts best first, then by fit and protein", () => {
    const r = rankAdvice(
      [opt({ name: "Porotta beef", verdict: "skip", calories: 900 }), opt({ name: "Fish curry meals", verdict: "best" }), opt({ name: "Veg biryani", verdict: "good", proteinG: 10 }), opt({ name: "Chicken tikka", verdict: "good", proteinG: 35 })],
      { calories: 500, budget: 200 },
      [],
    );
    expect(r.map((o) => o.name)).toEqual(["Fish curry meals", "Chicken tikka", "Veg biryani", "Porotta beef"]);
    expect(r.at(-1)!.fitsCalories).toBe(false);
  });

  it("checks this meal's budget and calories", () => {
    const [o] = rankAdvice([opt({ price: 260, calories: 520 })], { calories: 500, budget: 200 }, []);
    expect(o).toMatchObject({ fitsBudget: false, fitsCalories: true });
    expect(rankAdvice([opt({ price: null })], { calories: 500, budget: 200 }, [])[0]!.fitsBudget).toBe(true);
  });

  it("never recommends a dish with the user's allergen", () => {
    const r = rankAdvice([opt({ name: "Peanut chaat", verdict: "best" }), opt({ name: "Sprouts chaat", verdict: "good" })], { calories: 300, budget: null }, ["Peanut"]);
    expect(r[0]!.name).toBe("Sprouts chaat");
    expect(r[1]).toMatchObject({ verdict: "skip", allergenWarnings: ["peanut"] });
  });

  it("fills optional fields", () => {
    const a = FoodAdviceSchema.parse({ seen: "A menu", pick: "Appam", notes: "", options: [{ name: "Appam", calories: 120, proteinG: 2, verdict: "good", why: "Light" }] });
    expect(a.options[0]).toMatchObject({ source: null, price: null, tweak: null });
  });
});
