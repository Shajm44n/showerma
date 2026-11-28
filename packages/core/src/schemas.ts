import { z } from "zod";

/**
 * Shared domain schemas. Used for API validation on the web server, form
 * validation in the browser, AI structured outputs, and (later) the native app.
 */

export const Sex = z.enum(["female", "male"]);
export type Sex = z.infer<typeof Sex>;

export const ActivityLevel = z.enum([
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
]);
export type ActivityLevel = z.infer<typeof ActivityLevel>;

export const DietType = z.enum([
  "omnivore",
  "vegetarian",
  "eggetarian",
  "vegan",
  "pescatarian",
  "jain",
  "halal",
  "kosher",
]);
export type DietType = z.infer<typeof DietType>;

export const GoalType = z.enum(["lose", "maintain", "gain"]);
export type GoalType = z.infer<typeof GoalType>;

export const GoalSchema = z.object({
  type: GoalType,
  targetWeightKg: z.number().positive().max(400).optional(),
  /** ISO date (YYYY-MM-DD). */
  targetDate: z.iso.date().optional(),
});
export type Goal = z.infer<typeof GoalSchema>;

export const ProfileSchema = z.object({
  name: z.string().min(1).max(80),
  sex: Sex,
  age: z.number().int().min(18).max(100),
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(25).max(400),
  activityLevel: ActivityLevel,
  /** Country, e.g. "India". */
  country: z.string().min(1).max(80),
  /** State / region / city, e.g. "Kerala". Drives regional dishes & availability. */
  region: z.string().max(80).default(""),
  cuisines: z.array(z.string().max(40)).max(10).default([]),
  dietType: DietType,
  allergies: z.array(z.string().max(40)).max(20).default([]),
  dislikes: z.array(z.string().max(40)).max(30).default([]),
  /** Self-reported conditions, e.g. "type 2 diabetes", "PCOS", "hypertension". */
  conditions: z.array(z.string().max(60)).max(20).default([]),
  goal: GoalSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;
export type ProfileInput = z.input<typeof ProfileSchema>;

// ---------------------------------------------------------------------------
// Labs

export const LabMarkerCode = z.enum([
  "hba1c",
  "fasting_glucose",
  "total_cholesterol",
  "ldl",
  "hdl",
  "triglycerides",
  "vitamin_d",
  "vitamin_b12",
  "hemoglobin",
  "ferritin",
  "tsh",
  "creatinine",
  "uric_acid",
  "other",
]);
export type LabMarkerCode = z.infer<typeof LabMarkerCode>;

export const LabMarkerSchema = z.object({
  code: LabMarkerCode,
  /** Name as printed on the report. */
  name: z.string(),
  value: z.number(),
  unit: z.string(),
  /** Reference range printed on the report, if any. */
  refLow: z.number().nullable().optional(),
  refHigh: z.number().nullable().optional(),
});
export type LabMarker = z.infer<typeof LabMarkerSchema>;

export const LabReportSchema = z.object({
  /** ISO date the sample was taken, if found on the report. */
  takenOn: z.string().nullable().optional(),
  labName: z.string().nullable().optional(),
  markers: z.array(LabMarkerSchema),
});
export type LabReport = z.infer<typeof LabReportSchema>;

// ---------------------------------------------------------------------------
// Meals

export const NutrientsSchema = z.object({
  calories: z.number().min(0),
  proteinG: z.number().min(0),
  carbsG: z.number().min(0),
  fatG: z.number().min(0),
  fiberG: z.number().min(0).optional(),
});
export type Nutrients = z.infer<typeof NutrientsSchema>;

export const MealSlot = z.enum(["breakfast", "lunch", "snack", "dinner"]);
export type MealSlot = z.infer<typeof MealSlot>;

export const FoodItemSchema = NutrientsSchema.extend({
  name: z.string(),
  /** Human portion, e.g. "2 idli", "1 cup (150 g)". */
  portion: z.string(),
});
export type FoodItem = z.infer<typeof FoodItemSchema>;

export const MealEstimateSchema = z.object({
  title: z.string(),
  items: z.array(FoodItemSchema),
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string(),
});
export type MealEstimate = z.infer<typeof MealEstimateSchema>;

export const MealLogInputSchema = z.object({
  slot: MealSlot,
  title: z.string().min(1).max(120),
  items: z.array(FoodItemSchema).min(1),
  eatenAt: z.iso.datetime().optional(),
  photoPath: z.string().optional(),
});
export type MealLogInput = z.infer<typeof MealLogInputSchema>;

// ---------------------------------------------------------------------------
// Meal plans

export const PlannedMealSchema = NutrientsSchema.extend({
  slot: MealSlot,
  dish: z.string(),
  portion: z.string(),
  /** Why this dish fits the user (goal, lab flags, region). */
  why: z.string(),
});
export type PlannedMeal = z.infer<typeof PlannedMealSchema>;

export const PlanDaySchema = z.object({
  day: z.string(),
  meals: z.array(PlannedMealSchema),
});
export type PlanDay = z.infer<typeof PlanDaySchema>;

export const MealPlanSchema = z.object({
  days: z.array(PlanDaySchema),
  notes: z.string(),
});
export type MealPlan = z.infer<typeof MealPlanSchema>;

// ---------------------------------------------------------------------------

export const WeightEntryInputSchema = z.object({
  weightKg: z.number().min(25).max(400),
  date: z.iso.date().optional(),
});
export type WeightEntryInput = z.infer<typeof WeightEntryInputSchema>;
