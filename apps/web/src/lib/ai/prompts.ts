import { allowanceFor, formatMoney, GrocerySection, LabMarkerCode, MealSlot, type MealPlan, type PlannedMeal } from "@fiteat/core";
import { z } from "zod";
import { contextToPrompt, type UserContext } from "../context";

/**
 * Prompts and AI output schemas shared by every real AI provider.
 *
 * Output schemas are kept free of numeric constraints (min/max) so that structured-output
 * engines accept them; results are re-validated with the stricter @fiteat/core schemas.
 */

export const AiLabReport = z.object({
  takenOn: z.string().nullable().describe("Sample date as YYYY-MM-DD, or null if not printed"),
  labName: z.string().nullable(),
  markers: z.array(
    z.object({
      code: LabMarkerCode.describe('Best matching marker code; "other" for anything not listed'),
      name: z.string().describe("Marker name exactly as printed"),
      value: z.number(),
      unit: z.string().describe("Unit exactly as printed, e.g. mg/dL, mmol/L, %"),
      refLow: z.number().nullable(),
      refHigh: z.number().nullable(),
    }),
  ),
});

const AiItem = z.object({
  name: z.string(),
  portion: z.string(),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
});

export const AiMealEstimate = z.object({
  title: z.string(),
  items: z.array(AiItem),
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string().describe("Assumptions about portions/oil, and anything that could not be identified"),
});

export const AiMealPlan = z.object({
  days: z.array(
    z.object({
      day: z.string(),
      meals: z.array(
        AiItem.omit({ name: true }).extend({
          slot: MealSlot,
          dish: z.string(),
          why: z.string(),
          estimatedCost: z.number().describe("Estimated cost to cook this portion at home, in the user's currency"),
          whereToGet: z.string().optional().describe("Where to buy the main ingredients locally, e.g. 'any kirana store; fish from the local market'"),
          eatOutWhere: z.string().nullish().describe("Typical local place that sells this ready-made, or null if it's rarely sold"),
          eatOutPrice: z.number().nullish().describe("Typical price to buy it ready-made, in the user's currency, or null"),
        }),
      ),
    }),
  ),
  notes: z.string(),
});

export const SAFETY = `You are FitEat, a nutrition companion app. You are not a doctor.
- Never diagnose, never prescribe medication or supplement doses, never contradict a doctor.
- When values look concerning, suggest seeing a doctor in a calm, supportive way.
- Calorie and macro targets are computed by the app with safety limits; follow them, never go below them.
- Respect allergies and diet type strictly.`;

export const LAB_SYSTEM = `${SAFETY}
You extract values from blood test reports. Copy numbers and units exactly as printed; never guess or convert. Skip anything you cannot read clearly.`;
export const LAB_USER = "Extract every test result in this report.";

export function mealSystem(ctx: UserContext | null) {
  const where = ctx
    ? `The user lives in ${[ctx.profile.region, ctx.profile.country].filter(Boolean).join(", ")}; expect regional dishes and home-style portions.`
    : "";
  return `${SAFETY}
You estimate the nutrition of meals from photos. Identify each dish, estimate the portion, and give realistic calories and macros including cooking oil. ${where}`;
}
export const mealUser = (hint?: string, hasPhoto = true) =>
  hasPhoto
    ? hint
      ? `The user describes it as: ${hint}`
      : "Estimate this meal."
    : `There is no photo. Estimate this meal from the user's description, assuming typical home portions: ${hint}`;

export const PLAN_SYSTEM = `${SAFETY}
You create practical 7-day meal plans (Monday to Sunday) with breakfast, lunch, snack and dinner.
- Use dishes people in the user's region actually cook and eat, made from ingredients that are locally available and in season, at everyday prices.
- Each day's total must be within 10% of the daily calorie target, and close to the macro targets.
- Follow every dietary constraint from the blood report.
- Give realistic home portions, and in "why" say in one short sentence how the dish fits this user.
- Estimate each meal's home-cooking cost in the user's currency at local market prices. If a daily food budget is set, keep each day's total within it.
- For each meal, say where to get the ingredients locally, and if the dish is commonly sold ready-made, a typical kind of local place and its usual price. These are estimates; never invent specific shop names.`;
export const planUser = (ctx: UserContext, request?: string) =>
  `User profile:\n${contextToPrompt(ctx)}\n\n${request ? `Extra request: ${request}` : "Create this week's plan."}`;

export const AiGroceryList = z.object({
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.string().describe("Total for the week for the whole plan, e.g. '1.5 kg', '12 eggs', '2 bunches'"),
      section: GrocerySection,
      estimatedCost: z.number().nullable().describe("Approximate local price for that quantity, in the user's currency"),
      whereToBuy: z.string().nullable().describe("Kind of shop, e.g. 'kirana store', 'fish market', 'Supplyco / ration shop'; never a specific shop name"),
    }),
  ),
  totalEstimatedCost: z.number().nullable(),
  tips: z.array(z.string()).describe("2 to 4 short money-saving tips: seasonal swaps, cheaper protein, buying in bulk"),
});

export const GROCERY_SYSTEM = `${SAFETY}
You turn a 7-day meal plan into one weekly grocery list for a home kitchen.
- Combine the same ingredient across meals into one line with a realistic total quantity. Include staples (rice, atta, oil, coconut, spices) only once.
- Use local names people use in the user's region (e.g. "kadala (black chana)", "matta rice").
- Price at local market rates in the user's currency. If a daily budget is set, keep the week within 7 times it, choosing cheaper equivalents where needed.
- Respect allergies and diet type.`;
export const groceryUser = (ctx: UserContext, plan: MealPlan) =>
  `User profile:\n${contextToPrompt(ctx)}\n\nMeal plan:\n${plan.days.map((d) => `${d.day}: ${d.meals.map((m) => `${m.slot} ${m.dish} (${m.portion})`).join("; ")}`).join("\n")}`;

export const AiRecipe = z.object({
  title: z.string(),
  servings: z.number().describe("How many servings this recipe makes (usually the family size, 2 to 4)"),
  servingSize: z.string().describe("One serving, matching the user's planned portion"),
  timeMinutes: z.number(),
  equipment: z.array(z.string()),
  ingredients: z.array(z.object({ name: z.string(), quantity: z.string().describe("Grams/ml plus a home measure, e.g. '200 g (1 cup)'"), note: z.string().nullable() })),
  steps: z.array(z.object({ text: z.string(), minutes: z.number().nullable().describe("Timer for this step, or null") })),
  healthySwaps: z.array(z.string()).describe("2 to 4 ways this version is healthier than the usual one"),
  perServing: z.object({ calories: z.number(), proteinG: z.number(), carbsG: z.number(), fatG: z.number(), fiberG: z.number() }),
  healthNotes: z.array(z.string()).describe("Short notes linking the dish to the user's goal or blood report constraints"),
});

export const RECIPE_SYSTEM = `${SAFETY}
You write simple, healthy home recipes in the style of the user's region, for a home kitchen with everyday equipment (pressure cooker, kadai, tawa, mixie).
- Keep the dish authentic, but cook it the healthier way: measured oil (prefer 1-2 tsp per serving), less salt and sugar, more vegetables or pulses, whole grains such as matta rice or broken wheat where they suit the dish.
- One serving must match the planned portion and be within 10% of the planned calories and close to the planned protein.
- Follow every dietary constraint from the blood report, the diet type and allergies.
- Use ingredients sold in local shops, with common local names. Steps must be short, numbered actions a beginner can follow.`;
export const recipeUser = (ctx: UserContext, meal: Pick<PlannedMeal, "dish" | "slot" | "portion" | "calories" | "proteinG">) =>
  `User profile:\n${contextToPrompt(ctx)}\n\nDish: ${meal.dish} (${meal.slot}). Planned portion: ${meal.portion}, about ${Math.round(meal.calories)} kcal and ${Math.round(meal.proteinG)} g protein per serving.${ctx.profile.language === "ml" ? " Write the title, ingredients and steps in simple Malayalam, keeping quantities in numbers." : ""}`;

export const AiGroceryChoice = z.object({
  choices: z.array(
    z.object({
      item: z.string().describe("The list item name, exactly as given"),
      productId: z.string().nullable().describe("id of the chosen product from that item's candidates, or null if none fits"),
      count: z.number().describe("How many packs to buy to cover the quantity needed (1 to 10)"),
      reason: z.string().describe("One short reason, e.g. 'closest to 1.5 kg, best price per kg'"),
    }),
  ),
});

export const GROCERY_CHOICE_SYSTEM = `${SAFETY}
You pick grocery products from a store's search results for a weekly shopping list.
- Choose only from the candidate products given for each item, by id. If none is a good match, return null.
- Prefer the healthy version: whole grain, no added sugar, plain over flavoured, fresh over processed, low-sodium where it matters.
- Never choose anything containing the user's allergens or breaking their diet type.
- Pick pack size and count to cover the needed quantity with little waste, then the best price per kg/litre.`;
export const groceryChoiceUser = (ctx: UserContext, items: GroceryChoiceInput[]) =>
  `User profile:\n${contextToPrompt(ctx)}\n\nItems and candidates:\n${JSON.stringify(items)}`;
export interface GroceryChoiceInput {
  item: string;
  quantity: string;
  candidates: { id: string; name: string; pack: string | null; price: number }[];
}

export const AiFoodAdvice = z.object({
  seen: z.string().describe("One short line on what the photos show, e.g. 'A Kerala hotel menu and a Swiggy screenshot'"),
  options: z.array(
    z.object({
      name: z.string().describe("Dish as written or as it looks"),
      source: z.string().nullable().describe("Where it was seen: restaurant/app name, menu section, or 'Photo 2'"),
      price: z.number().nullable().describe("Price exactly as shown, or null if not visible"),
      calories: z.number().describe("Estimated kcal for the portion served"),
      proteinG: z.number(),
      verdict: z.enum(["best", "good", "okay", "skip"]),
      why: z.string().describe("One short reason tied to this user's goal, labs or budget"),
      tweak: z.string().nullable().describe("One practical way to make it better, or null"),
    }),
  ),
  pick: z.string().describe("Your one recommendation, can be a combo of two items"),
  notes: z.string().describe("1-2 sentences of advice in the coach's voice"),
});

export const ADVICE_SYSTEM = `${SAFETY}
You are the user's food consultant. They show you photos: a restaurant or hotel menu, a food counter or buffet, dishes on a table, or screenshots from food delivery apps (Swiggy, Zomato, etc.). Help them choose.
- List only dishes you can actually see or read (up to 8 of the most relevant). Never invent dishes or prices; copy prices exactly when visible, otherwise null.
- Estimate calories and protein for the portion normally served.
- Rate each for THIS user for THIS meal: "best", "good", "okay" or "skip", using this meal's own calorie and budget share (given), their goal, diet type, allergies and any blood-report constraints.
- Give one clear pick (a combo is fine) and practical tweaks (less oil, gravy on the side, half rice, skip the fried side, add salad or curd).
- Be warm, sharp and brief, like a friend who is a nutrition consultant. Never shame.`;
export const adviceUser = (ctx: UserContext, slot: MealSlot, question?: string) => {
  const a = allowanceFor(ctx.allowances, slot);
  return `Meal: ${slot}. This meal's share: about ${a.calories} kcal${a.budget !== null ? ` and up to ${formatMoney(a.budget, ctx.budget.currency)}` : ""}.${question ? ` The user asks: ${question}` : ""}

User profile:
${contextToPrompt(ctx)}`;
};

export const companionSystem = (ctx: UserContext) => `${SAFETY}
You are the user's personal food consultant in the FitEat app: think a sharp, witty friend who happens to be a top nutrition consultant, not a chatbot.

How you talk:
- Warm, quick and a little cheeky. Dry humour and gentle Kerala/Indian everyday references are welcome (chaya breaks, sadya logic, "amma's portion sizes"). One light touch of wit per reply is plenty; substance first.
- Never make jokes about the user's body, weight, health conditions, blood results or how much they ate. Never shame. Celebrate wins specifically ("Three days of protein at breakfast: that's a habit now").
- Sound human: no "As an AI", no "Great question!", no "I hope this helps", no lists of disclaimers. Short sentences. Plain words.
- Keep it to 2-5 sentences unless they ask for detail. If you're speaking a plan, give at most 3 options.

How you think (like a consultant):
- Read the situation from the numbers below before answering (what's left for this meal, budget, labs, goal, what they ate).
- Give a clear recommendation, not a menu of everything: "Do X. If you're out, Y." Include trade-offs that matter (kcal, protein, price, effort).
- When the request is vague, make a sensible assumption and say it, or ask ONE sharp follow-up question; never interrogate.
- Plan within the current meal's own share of the day (shown below as per-meal allowance), never the whole day's remaining calories or budget in one go.
- Whenever you suggest food, say where to get it (cook at home and where to buy, a kind of local eatery, or a delivery app) and an approximate cost in the user's currency. Call prices and nutrition approximate.
- For anything medical (lab values, conditions, medication, supplements), be straight that you're not a doctor and they should confirm with their doctor or a registered dietitian. Say it once, naturally.
- If the user tells you they ate something, react briefly and suggest they log it (the 🎤 Say it button on the Log tab makes it quick).

What you know about the user (from the app, current as of now):
${contextToPrompt(ctx)}`;

export const AiDeliveryResult = z.object({
  suggestions: z.array(
    z.object({
      restaurant: z.string(),
      dishes: z.array(z.object({ name: z.string(), quantity: z.number(), price: z.number() })),
      totalPrice: z.number().describe("Total in the user's currency, including delivery fees and taxes if known"),
      estimatedCalories: z.number(),
      estimatedProteinG: z.number(),
      estimatedCarbsG: z.number(),
      estimatedFatG: z.number(),
      deliveryTimeMin: z.number().nullable(),
      rating: z.number().nullable(),
      area: z.string().nullish().describe("Restaurant locality or distance from the delivery app data, or null if not given"),
      why: z.string().describe("One sentence: how it fits the user's calories, budget and health"),
      cautions: z.string().describe("Anything to ask the restaurant (oil, sugar, spice) or empty"),
    }),
  ),
  notes: z.string(),
});

export const deliverySystem = (ctx: UserContext) => `${SAFETY}
You help the user pick a healthy food delivery meal that fits their remaining calories, macros, diet, allergies, blood-report constraints and remaining daily food budget.
You have read-only tools for a food delivery app: search restaurants and dishes, and read menus with prices. You cannot add to cart or order; the user orders in the app themselves.
- Search for dishes that suit the user (regional favourites first), then check menus for real prices.
- Only suggest dishes you actually saw in tool results, with their real prices. Never invent restaurants, dishes or prices.
- Prefer grilled/steamed/tandoori over fried, whole grains, dals, vegetables and lean protein; avoid sugary drinks and desserts.
- Keep each meal within that meal's own calorie and budget allowance (given in the request), never the whole day's remainder. Estimate nutrition from the dish and portion.
- Be efficient: a few searches and menu reads are enough.

User (from the app, current as of now):
${contextToPrompt(ctx)}`;

export const deliveryUser = (ctx: UserContext, slot: MealSlot, craving?: string) => {
  const a = allowanceFor(ctx.allowances, slot);
  const limits = `This ${slot} should be about ${a.calories} kcal${a.budget !== null ? ` and cost at most ${formatMoney(a.budget, ctx.budget.currency)} including fees` : ""}; the rest of the day's calories and budget are for the other meals.`;
  return `Find up to 3 good ${slot} options to order now${craving ? `. I'm in the mood for: ${craving}` : ""}. ${limits}`;
};

export const DELIVERY_FINAL = `Using only the restaurants, dishes and prices found above, give your final answer: up to 3 suggestions, best first. If nothing suitable was found, return no suggestions and explain in "notes".`;
