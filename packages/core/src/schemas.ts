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
  /** Daily food budget in `currency` (home food + delivery). Optional. */
  dailyBudget: z.number().positive().max(1_000_000).optional(),
  /** ISO 4217 code, e.g. "INR". */
  currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
  /** IANA time zone from the user's device, e.g. "Asia/Kolkata". Defines "today". */
  timezone: z.string().max(60).optional(),
  /** App language. */
  language: z.enum(["en", "ml"]).default("en"),
  /** Taking a GLP-1 medicine such as semaglutide (prescribed by a doctor). */
  onGlp1: z.boolean().default(false),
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

/** Meal times. The four main ones are planned; mid-morning and late-night are extra logs that share the snack budget. */
export const MealSlot = z.enum(["breakfast", "lunch", "snack", "dinner", "mid_morning", "late_night"]);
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
  /** What the user paid, in their currency (e.g. a delivery order). */
  cost: z.number().min(0).max(1_000_000).optional(),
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
  /** Estimated cost to cook at home, in the user's currency. */
  estimatedCost: z.number().min(0).optional(),
  /** Where to get it: where to buy the ingredients locally (market, supermarket, online grocery). */
  whereToGet: z.string().optional(),
  /** A typical place to eat it out (e.g. "Kerala 'meals' hotels"), if commonly sold. */
  eatOutWhere: z.string().nullable().optional(),
  /** Typical price to buy it ready-made, in the user's currency. */
  eatOutPrice: z.number().min(0).nullable().optional(),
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

// ---------------------------------------------------------------------------
// Delivery suggestions (e.g. from the Swiggy Food MCP server)

export const DeliveryDishSchema = z.object({
  name: z.string(),
  quantity: z.number().int().min(1).max(20),
  price: z.number().min(0),
});
export type DeliveryDish = z.infer<typeof DeliveryDishSchema>;

export const DeliverySuggestionSchema = z.object({
  restaurant: z.string(),
  dishes: z.array(DeliveryDishSchema).min(1),
  /** Total including delivery fees/taxes when known, in the user's currency. */
  totalPrice: z.number().min(0),
  estimatedCalories: z.number().min(0),
  estimatedProteinG: z.number().min(0),
  estimatedCarbsG: z.number().min(0),
  estimatedFatG: z.number().min(0),
  deliveryTimeMin: z.number().min(0).nullable(),
  rating: z.number().min(0).max(5).nullable(),
  /** Restaurant locality / distance as given by the delivery app. */
  area: z.string().nullable().default(null),
  why: z.string(),
  cautions: z.string(),
});
export type DeliverySuggestion = z.infer<typeof DeliverySuggestionSchema>;

export const DeliveryResultSchema = z.object({
  suggestions: z.array(DeliverySuggestionSchema),
  notes: z.string(),
});
export type DeliveryResult = z.infer<typeof DeliveryResultSchema>;

// ---------------------------------------------------------------------------
// Weekly grocery list (from the meal plan)

export const GrocerySection = z.enum(["vegetables", "fruits", "grains", "pulses", "fish_meat_eggs", "dairy", "spices_oil", "other"]);
export type GrocerySection = z.infer<typeof GrocerySection>;

export const GroceryItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.string(),
  section: GrocerySection,
  estimatedCost: z.number().min(0).nullable(),
  whereToBuy: z.string().nullable(),
  /** A real product and price found in a store (e.g. by the user's Claude on Instamart). */
  found: z
    .object({ product: z.string(), price: z.number().min(0), source: z.string(), url: z.string().nullable().default(null) })
    .nullable()
    .default(null),
});
export type GroceryItem = z.infer<typeof GroceryItemSchema>;

export const GroceryListSchema = z.object({
  items: z.array(GroceryItemSchema),
  totalEstimatedCost: z.number().min(0).nullable(),
  /** Money-saving tips: what is in season, what to buy from the weekly market, etc. */
  tips: z.array(z.string()),
});
export type GroceryList = z.infer<typeof GroceryListSchema>;

// ---------------------------------------------------------------------------
// Home recipes

export const RecipeSchema = z.object({
  title: z.string().min(1),
  servings: z.number().min(1).max(12),
  /** What one serving is, matching the planned portion. */
  servingSize: z.string(),
  timeMinutes: z.number().min(1).max(600),
  equipment: z.array(z.string()),
  ingredients: z.array(z.object({ name: z.string().min(1), quantity: z.string(), note: z.string().nullable().default(null) })).min(1),
  steps: z.array(z.object({ text: z.string().min(1), minutes: z.number().min(0).max(240).nullable().default(null) })).min(1),
  /** Healthier choices compared with the usual way of making it. */
  healthySwaps: z.array(z.string()),
  perServing: z.object({
    calories: z.number().min(0).max(3000),
    proteinG: z.number().min(0).max(300),
    carbsG: z.number().min(0).max(500),
    fatG: z.number().min(0).max(300),
    fiberG: z.number().min(0).max(100),
  }),
  /** Notes tied to the user's goal or blood report. */
  healthNotes: z.array(z.string()),
});
export type Recipe = z.infer<typeof RecipeSchema>;
