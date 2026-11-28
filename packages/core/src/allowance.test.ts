import { describe, expect, it } from "vitest";
import { allowanceFor, mealAllowances, slotForHour } from "./allowance";

describe("mealAllowances", () => {
  it("splits an empty day by meal shares", () => {
    const a = mealAllowances({ targetCalories: 2000, dailyBudget: 400, meals: [] });
    expect(a.map((x) => [x.slot, x.calories, x.budget])).toEqual([
      ["breakfast", 500, 100],
      ["lunch", 700, 140],
      ["snack", 200, 40],
      ["dinner", 600, 120],
    ]);
    expect(a.reduce((s, x) => s + x.calories, 0)).toBe(2000);
  });

  it("re-balances after a light breakfast, but caps each meal", () => {
    const a = mealAllowances({ targetCalories: 2000, dailyBudget: 400, meals: [{ slot: "breakfast", calories: 200, cost: 30 }] });
    const lunch = allowanceFor(a, "lunch");
    // 1800 left over lunch+snack+dinner (0.75 share) → lunch 840, capped at 875 (1.25 × 700)
    expect(lunch.calories).toBe(840);
    expect(allowanceFor(a, "breakfast")).toMatchObject({ logged: true, status: "ok", eatenCalories: 200 });
  });

  it("never lets one meal take the whole day", () => {
    // Only dinner left with 1500 kcal and ₹350 remaining: still capped at 125% of dinner's share.
    const a = mealAllowances({
      targetCalories: 2000,
      dailyBudget: 400,
      meals: [
        { slot: "breakfast", calories: 200, cost: 20 },
        { slot: "lunch", calories: 300, cost: 30 },
        { slot: "snack", calories: 0, cost: 0 },
      ],
    });
    const dinner = allowanceFor(a, "dinner");
    expect(dinner.calories).toBe(750);
    expect(dinner.budget).toBe(150);
  });

  it("shrinks the rest of the day after a big meal and flags it", () => {
    const a = mealAllowances({ targetCalories: 2000, dailyBudget: null, meals: [{ slot: "lunch", calories: 1200 }] });
    expect(allowanceFor(a, "lunch").status).toBe("over");
    // 800 left over breakfast(0.25)+snack(0.1)+dinner(0.3) = 0.65
    expect(allowanceFor(a, "dinner").calories).toBe(369);
    expect(allowanceFor(a, "dinner").budget).toBeNull();
  });

  it("picks the meal by time of day", () => {
    expect([7, 13, 17, 21].map(slotForHour)).toEqual(["breakfast", "lunch", "snack", "dinner"]);
  });
});
