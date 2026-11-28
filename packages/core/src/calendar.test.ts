import { describe, expect, it } from "vitest";
import { dayStatus, monthGrid, shiftMonth, summarizeMonth } from "./calendar";

describe("calendar", () => {
  it("rates days against the target", () => {
    expect(dayStatus({ meals: 0, calories: 0, cost: 0 }, 1800)).toBe("none");
    expect(dayStatus({ meals: 1, calories: 400, cost: 0 }, 1800)).toBe("partial");
    expect(dayStatus({ meals: 4, calories: 1750, cost: 0 }, 1800)).toBe("on");
    expect(dayStatus({ meals: 4, calories: 2200, cost: 0 }, 1800)).toBe("over");
    expect(dayStatus({ meals: 3, calories: 1300, cost: 0 }, 1800)).toBe("light");
  });

  it("lays out a month from Monday", () => {
    const weeks = monthGrid("2026-11"); // 1 Nov 2026 is a Sunday
    expect(weeks[0]).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("summarises the month", () => {
    const days = new Map([
      ["2026-11-01", { meals: 4, calories: 1800, cost: 300 }],
      ["2026-11-02", { meals: 4, calories: 2300, cost: 500 }],
      ["2026-11-03", { meals: 3, calories: 1200, cost: 0 }],
    ]);
    expect(summarizeMonth(days, 1800, 400)).toEqual({ logged: 3, onTarget: 1, over: 1, light: 1, avgCalories: 1767, withinBudget: 1, budgetDays: 2 });
  });
});
