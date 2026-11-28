import { describe, expect, it } from "vitest";
import {
  bmi,
  bmiCategory,
  bmr,
  calorieTarget,
  CALORIE_FLOOR,
  macroTargets,
  normalizeMarker,
  ProfileSchema,
  summarizeLabs,
  sumNutrients,
  validatePlan,
  type Profile,
} from "./index";

const base: Profile = ProfileSchema.parse({
  name: "Test",
  sex: "female",
  age: 35,
  heightCm: 160,
  weightKg: 75,
  activityLevel: "light",
  country: "India",
  region: "Kerala",
  dietType: "vegetarian",
  goal: { type: "lose", targetWeightKg: 65 },
});

describe("body", () => {
  it("computes BMI and category", () => {
    expect(bmi(75, 160)).toBe(29.3);
    expect(bmiCategory(29.3)).toBe("overweight");
    expect(bmiCategory(24, { asianCutoffs: true })).toBe("overweight");
    expect(bmiCategory(24)).toBe("normal");
  });

  it("computes Mifflin-St Jeor BMR", () => {
    // 10*75 + 6.25*160 - 5*35 - 161 = 1414
    expect(bmr(base)).toBe(1414);
  });

  it("uses the default loss rate without a date", () => {
    const t = calorieTarget(base);
    expect(t.weeklyChangeKg).toBe(-0.5);
    expect(t.weeksToGoal).toBe(20);
    expect(t.calories).toBeLessThan(t.tdee);
  });

  it("caps an aggressive target date and never goes below the floor", () => {
    const p = { ...base, goal: { type: "lose" as const, targetWeightKg: 55, targetDate: "2026-02-01" } };
    const t = calorieTarget(p, new Date("2026-01-01"));
    expect(t.weeklyChangeKg).toBeGreaterThanOrEqual(-1);
    expect(t.calories).toBeGreaterThanOrEqual(CALORIE_FLOOR.female);
    expect(t.notes.length).toBeGreaterThan(0);
  });

  it("caps gain rate", () => {
    const p = { ...base, weightKg: 45, goal: { type: "gain" as const, targetWeightKg: 60, targetDate: "2026-02-01" } };
    const t = calorieTarget(p, new Date("2026-01-01"));
    expect(t.weeklyChangeKg).toBe(0.5);
    expect(t.calories).toBeGreaterThan(t.tdee);
  });

  it("maintain returns TDEE", () => {
    const t = calorieTarget({ ...base, goal: { type: "maintain" } });
    expect(t.calories).toBe(t.tdee);
  });
});

describe("labs", () => {
  it("normalises SI units", () => {
    expect(normalizeMarker({ code: "fasting_glucose", name: "FBS", value: 7, unit: "mmol/L" })?.value).toBeCloseTo(126.1, 0);
    expect(normalizeMarker({ code: "vitamin_d", name: "25-OH D", value: 50, unit: "nmol/L" })?.value).toBeCloseTo(20, 0);
    expect(normalizeMarker({ code: "hba1c", name: "HbA1c", value: 48, unit: "mmol/mol" })?.value).toBe(6.5);
    expect(normalizeMarker({ code: "ldl", name: "LDL", value: 3, unit: "furlongs" })).toBeNull();
  });

  it("flags markers and merges constraints", () => {
    const s = summarizeLabs(
      [
        { code: "hba1c", name: "HbA1c", value: 6.0, unit: "%" },
        { code: "ldl", name: "LDL", value: 145, unit: "mg/dL" },
        { code: "vitamin_d", name: "Vit D", value: 35, unit: "ng/mL" },
        { code: "other", name: "ESR", value: 10, unit: "mm/hr" },
      ],
      "female",
    );
    expect(s.flags.find((f) => f.code === "hba1c")?.status).toBe("borderline");
    expect(s.flags.find((f) => f.code === "vitamin_d")?.status).toBe("normal");
    expect(s.constraints).toContain("low_gi");
    expect(s.constraints).toContain("limit_saturated_fat");
    expect(s.needsDoctor).toBe(false);
    expect(s.uninterpreted).toHaveLength(1);
  });

  it("asks for a doctor on clearly abnormal values", () => {
    const s = summarizeLabs([{ code: "creatinine", name: "Creatinine", value: 2, unit: "mg/dL" }], "male");
    expect(s.needsDoctor).toBe(true);
    expect(s.constraints).toContain("moderate_protein");
  });
});

describe("nutrition", () => {
  it("lowers protein when kidney markers are raised", () => {
    const normal = macroTargets(base, 1600);
    const kidney = macroTargets(base, 1600, ["moderate_protein"]);
    expect(kidney.proteinG).toBeLessThan(normal.proteinG);
    expect(kidney.proteinG).toBe(60);
  });

  it("sums nutrients", () => {
    expect(
      sumNutrients([
        { calories: 100, proteinG: 5, carbsG: 10, fatG: 2 },
        { calories: 200, proteinG: 10, carbsG: 20, fatG: 4, fiberG: 3 },
      ]),
    ).toEqual({ calories: 300, proteinG: 15, carbsG: 30, fatG: 6, fiberG: 3 });
  });

  it("validates plans against target and allergies", () => {
    const meal = { slot: "lunch" as const, dish: "Peanut chikki", portion: "2 pieces", calories: 400, proteinG: 10, carbsG: 40, fatG: 20, why: "" };
    const issues = validatePlan(
      { days: [{ day: "Mon", meals: [meal] }], notes: "" },
      { targetCalories: 1600, allergies: ["peanut"] },
    );
    expect(issues.some((i) => i.message.includes("peanut"))).toBe(true);
    expect(issues.some((i) => i.message.includes("kcal"))).toBe(true);
  });
});
