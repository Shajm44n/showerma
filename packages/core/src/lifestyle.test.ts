import { describe, expect, it } from "vitest";
import {
  activityBonus,
  activityCalories,
  caloriesFromMacros,
  daysUntil,
  KERALA_FOODS,
  macroTargets,
  nextLabDue,
  occasionTips,
  searchFoods,
} from "./index";

describe("Kerala food library", () => {
  it("finds dishes by English, Manglish and Malayalam names", () => {
    expect(searchFoods("puttu")[0]?.id).toBe("puttu");
    expect(searchFoods("meen curry")[0]?.id).toBe("fish-curry");
    expect(searchFoods("കടല")[0]?.id).toBe("kadala-curry");
    expect(searchFoods("parotta")[0]?.id).toBe("porotta");
    expect(searchFoods("")).toEqual([]);
  });

  it("has internally consistent nutrition (calories within 20% of macros)", () => {
    for (const food of KERALA_FOODS) {
      const fromMacros = caloriesFromMacros(food);
      expect(Math.abs(food.calories - fromMacros) / food.calories, food.id).toBeLessThan(0.2);
    }
    expect(new Set(KERALA_FOODS.map((f) => f.id)).size).toBe(KERALA_FOODS.length);
  });
});

describe("activity", () => {
  it("estimates calories and adds back only half, capped", () => {
    expect(activityCalories("brisk_walk", 30, 70)).toBe(116); // (4.3-1)*70*0.5
    expect(activityBonus(116)).toBe(58);
    expect(activityBonus(5000)).toBe(400);
  });
});

describe("GLP-1 and occasions", () => {
  it("raises protein for GLP-1 users", () => {
    const base = { weightKg: 80, goal: { type: "lose" as const } };
    expect(macroTargets({ ...base, onGlp1: true }, 1600).proteinG).toBeGreaterThan(macroTargets(base, 1600).proteinG);
  });

  it("adds sugar and GLP-1 advice to feast tips", () => {
    const t = occasionTips("onam", { lowGi: true, onGlp1: true });
    expect(t.onTheDay.join(" ")).toMatch(/sugar markers/);
    expect(t.onTheDay.join(" ")).toMatch(/GLP-1/);
    expect(occasionTips("ramadan").onTheDay.join(" ")).toMatch(/ask your doctor before fasting/);
  });
});

describe("lab re-tests", () => {
  it("re-tests in 3 months when abnormal, 6 when normal", () => {
    expect(nextLabDue("2026-09-15", true)).toBe("2026-12-15");
    expect(nextLabDue("2026-09-15", false)).toBe("2027-03-15");
    expect(daysUntil("2026-12-15", "2026-11-28")).toBe(17);
    expect(daysUntil("2026-11-20", "2026-11-28")).toBe(-8);
  });
});
