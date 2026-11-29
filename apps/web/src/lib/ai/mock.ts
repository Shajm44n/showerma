import { allowanceFor, type CoreSlot } from "@fiteat/core";
import { nextMealSlot } from "../context";
import type { DeliveryResult, FoodAdvice, GroceryList, Recipe, LabReport, MealEstimate, MealPlan, MealSlot, PlannedMeal } from "@fiteat/core";
import type { UserContext } from "../context";
import type { GroceryChoiceInput } from "./prompts";
import type { AIProvider, ChatTurn, FileInput, GroceryChoice, RecipeRequest } from "./types";

/**
 * Offline provider with realistic canned data. Used when ANTHROPIC_API_KEY is not set,
 * and in tests/CI. It ignores the file contents.
 */

const SLOT_SHARE: Record<CoreSlot, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };

const VEG_DISHES: Record<CoreSlot, [string, string][]> = {
  breakfast: [
    ["Vegetable oats upma", "1 bowl"],
    ["Ragi dosa with sambar", "2 dosa + 1 cup sambar"],
    ["Moong dal chilla with mint chutney", "2 chilla"],
    ["Idli with sambar", "3 idli + 1 cup sambar"],
  ],
  lunch: [
    ["Brown rice, dal, mixed vegetable thoran, curd", "1 cup rice + 1 cup dal + 1 cup veg"],
    ["Millet roti, rajma, cucumber salad", "2 roti + 1 cup rajma"],
    ["Quinoa pulao with raita", "1.5 cups + 1/2 cup raita"],
  ],
  snack: [
    ["Roasted chana and a guava", "30 g + 1 fruit"],
    ["Buttermilk and a handful of peanuts", "1 glass + 20 g"],
    ["Sprouts chaat", "1 cup"],
  ],
  dinner: [
    ["Chapati with palak paneer", "2 chapati + 1 cup"],
    ["Vegetable khichdi with curd", "1.5 cups + 1/2 cup"],
    ["Avial with red rice", "1 cup + 3/4 cup rice"],
  ],
};

const WHERE: Record<CoreSlot, string> = {
  breakfast: "Batter, oats or millets from any grocery store or supermarket",
  lunch: "Rice, dal and vegetables from the local market or kirana store",
  snack: "Chana, sprouts and fruit from the local market",
  dinner: "Atta and vegetables from a kirana store; paneer from a dairy shop",
};

function plannedMeal(slot: CoreSlot, dayIndex: number, kcal: number, why: string): PlannedMeal {
  const options = VEG_DISHES[slot];
  const [dish, portion] = options[dayIndex % options.length]!;
  const calories = Math.round(kcal);
  return {
    slot,
    dish,
    portion,
    calories,
    proteinG: Math.round((calories * 0.22) / 4),
    carbsG: Math.round((calories * 0.5) / 4),
    fatG: Math.round((calories * 0.28) / 9),
    fiberG: Math.round(calories / 100),
    why,
    estimatedCost: Math.round(calories * 0.12),
    whereToGet: WHERE[slot],
    eatOutWhere: slot === "snack" ? "Tea stalls and bakeries" : "Local vegetarian hotels / 'meals' restaurants",
    eatOutPrice: Math.round(calories * 0.3),
  };
}

async function* streamText(text: string) {
  for (const word of text.split(/(\s+)/)) {
    yield word;
    await new Promise((r) => setTimeout(r, 15));
  }
}

export const mockProvider: AIProvider = {
  name: "mock",

  async extractLabReport(_file: FileInput): Promise<LabReport> {
    return {
      takenOn: new Date().toISOString().slice(0, 10),
      labName: "Sample Diagnostics",
      markers: [
        { code: "hba1c", name: "HbA1c", value: 6.1, unit: "%", refLow: 4, refHigh: 5.6 },
        { code: "fasting_glucose", name: "Fasting Blood Sugar", value: 108, unit: "mg/dL", refLow: 70, refHigh: 100 },
        { code: "ldl", name: "LDL Cholesterol", value: 142, unit: "mg/dL", refLow: null, refHigh: 100 },
        { code: "hdl", name: "HDL Cholesterol", value: 44, unit: "mg/dL", refLow: 50, refHigh: null },
        { code: "triglycerides", name: "Triglycerides", value: 168, unit: "mg/dL", refLow: null, refHigh: 150 },
        { code: "vitamin_d", name: "Vitamin D (25-OH)", value: 18, unit: "ng/mL", refLow: 30, refHigh: 100 },
        { code: "vitamin_b12", name: "Vitamin B12", value: 310, unit: "pg/mL", refLow: 200, refHigh: 900 },
        { code: "hemoglobin", name: "Haemoglobin", value: 12.4, unit: "g/dL", refLow: 12, refHigh: 15.5 },
        { code: "tsh", name: "TSH", value: 2.1, unit: "mIU/L", refLow: 0.4, refHigh: 4.5 },
      ],
    };
  },

  async estimateMeal(photo, hint): Promise<MealEstimate> {
    if (!photo && hint) {
      // The editor sends "Current log: … Correction from the user: …" when fixing an estimate.
      const fix = hint.match(/^Current log: ([\s\S]*?)(?:\. Correction from the user: ([\s\S]*))?$/);
      const what = (fix?.[1] ?? hint).replace(/\s*\([^)]*\)/g, "").trim();
      return {
        title: what.slice(0, 80),
        confidence: "low",
        notes: fix?.[2]
          ? `Sample re-estimate with your correction ("${fix[2].slice(0, 80)}").`
          : "Sample estimate from your description.",
        items: [{ name: what.slice(0, 60), portion: "1 serving", calories: 450, proteinG: 15, carbsG: 60, fatG: 15, fiberG: 5 }],
      };
    }
    return {
      title: hint?.trim() || "Rice, sambar and vegetable thoran",
      confidence: "medium",
      notes: "Sample estimate (demo).",
      items: [
        { name: "Steamed rice", portion: "1 cup (160 g)", calories: 205, proteinG: 4, carbsG: 45, fatG: 0.4, fiberG: 0.6 },
        { name: "Sambar", portion: "1 cup", calories: 140, proteinG: 7, carbsG: 20, fatG: 4, fiberG: 5 },
        { name: "Cabbage thoran", portion: "1/2 cup", calories: 90, proteinG: 2, carbsG: 8, fatG: 6, fiberG: 3 },
      ],
    };
  },

  async generatePlan(ctx: UserContext): Promise<MealPlan> {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const lowGi = ctx.labs?.constraints.includes("low_gi");
    const why = lowGi ? "Low-GI, high-fibre option that fits your blood sugar results." : "Balanced, regional option within your calorie target.";
    return {
      notes: `Sample ${ctx.profile.region || ctx.profile.country} plan at ${ctx.macros.calories} kcal/day.`,
      days: days.map((day, i) => ({
        day,
        meals: (Object.keys(SLOT_SHARE) as CoreSlot[]).map((slot) =>
          plannedMeal(slot, i, ctx.macros.calories * SLOT_SHARE[slot], why),
        ),
      })),
    };
  },

  async groceryList(ctx: UserContext): Promise<GroceryList> {
    const veg = ["vegetarian", "vegan", "jain"].includes(ctx.profile.dietType);
    const items: GroceryList["items"] = [
      { name: "Matta rice", quantity: "3 kg", section: "grains", estimatedCost: 180, whereToBuy: "Supplyco or kirana store" },
      { name: "Puttu podi / rice flour", quantity: "1 kg", section: "grains", estimatedCost: 70, whereToBuy: "kirana store" },
      { name: "Kadala (black chana)", quantity: "500 g", section: "pulses", estimatedCost: 55, whereToBuy: "kirana store" },
      { name: "Cherupayar (green gram)", quantity: "500 g", section: "pulses", estimatedCost: 65, whereToBuy: "kirana store" },
      { name: "Cabbage, beans, carrot, cheera", quantity: "3 kg mixed", section: "vegetables", estimatedCost: 180, whereToBuy: "local vegetable market" },
      { name: "Banana (nendran / robusta)", quantity: "1 dozen", section: "fruits", estimatedCost: 70, whereToBuy: "fruit stall" },
      veg
        ? { name: "Curd", quantity: "1 kg", section: "dairy", estimatedCost: 70, whereToBuy: "Milma booth" }
        : { name: "Sardine (mathi) / mackerel (ayala)", quantity: "1 kg", section: "fish_meat_eggs", estimatedCost: 200, whereToBuy: "fish market" },
      { name: "Eggs", quantity: "12", section: "fish_meat_eggs", estimatedCost: 84, whereToBuy: "kirana store" },
      { name: "Coconut", quantity: "3", section: "other", estimatedCost: 105, whereToBuy: "local market" },
      { name: "Coconut oil", quantity: "500 ml", section: "spices_oil", estimatedCost: 120, whereToBuy: "kirana store" },
    ].filter((i) => !(veg && ctx.profile.dietType !== "eggetarian" && i.name === "Eggs")) as GroceryList["items"];
    return {
      items,
      totalEstimatedCost: items.reduce((s, i) => s + (i.estimatedCost ?? 0), 0),
      tips: ["Sample list (demo).", "Sardines are among the cheapest sources of protein and omega-3.", "Buy vegetables from the weekly market for lower prices."],
    };
  },

  async adviseFromImages(ctx: UserContext, images: FileInput[], req: { slot: MealSlot; question?: string }): Promise<FoodAdvice> {
    const a = allowanceFor(ctx.allowances, req.slot);
    const cap = a.budget ?? 250;
    return {
      seen: `Sample reading of ${images.length} photo${images.length === 1 ? "" : "s"} (demo).`,
      pick: "Fish curry meals with red rice, gravy on the side",
      notes: `For this ${req.slot} you have about ${a.calories} kcal${a.budget !== null ? ` and ₹${a.budget}` : ""}. The fish meals give you the most protein for the money.${req.question ? ` (You asked: ${req.question})` : ""}`,
      options: [
        { name: "Fish curry meals (red rice)", source: "Photo 1", price: Math.round(cap * 0.7), calories: Math.round(a.calories * 0.95), proteinG: 32, verdict: "best", why: "Protein from fish, fibre from red rice, fits this meal.", tweak: "Take one serving of rice and skip the papadam." },
        { name: "Appam (2) with veg stew", source: "Photo 1", price: Math.round(cap * 0.5), calories: Math.round(a.calories * 0.8), proteinG: 9, verdict: "good", why: "Light and within budget, but low in protein.", tweak: "Add an egg roast for protein." },
        { name: "Peanut chaat", source: images.length > 1 ? "Photo 2" : "Photo 1", price: 60, calories: 320, proteinG: 12, verdict: "good", why: "Crunchy, filling snack.", tweak: null },
        { name: "Chicken biryani", source: images.length > 1 ? "Photo 2" : "Photo 1", price: Math.round(cap * 1.4), calories: Math.round(a.calories * 1.8), proteinG: 30, verdict: "skip", why: "Nearly double this meal's share and over budget.", tweak: "If you must, share it and add raita." },
      ],
    };
  },

  async chooseGroceryProducts(_ctx: UserContext, items: GroceryChoiceInput[]): Promise<GroceryChoice[]> {
    // Demo: the candidate sharing most words with the item name, then the cheapest; one pack.
    const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2));
    return items.map((i) => {
      const want = words(i.item);
      const score = (name: string) => [...words(name)].filter((w) => want.has(w)).length;
      const best = [...i.candidates].sort((a, b) => score(b.name) - score(a.name) || a.price - b.price)[0];
      return { item: i.item, productId: best?.id ?? null, count: 1, reason: best ? "Closest match at the lowest price" : "No match found" };
    });
  },

  async recipe(ctx: UserContext, meal: RecipeRequest): Promise<Recipe> {
    const kcal = Math.round(meal.calories);
    return {
      title: meal.dish,
      servings: 2,
      servingSize: meal.portion,
      timeMinutes: 30,
      equipment: ["Pressure cooker", "Kadai"],
      ingredients: [
        { name: "Main grain or pulse for the dish", quantity: "150 g (3/4 cup)", note: "Soak if using pulses" },
        { name: "Mixed vegetables", quantity: "200 g (2 cups)", note: null },
        { name: "Coconut oil", quantity: "2 tsp", note: "Measured, not poured" },
        { name: "Mustard seeds, curry leaves, turmeric", quantity: "to taste", note: null },
      ],
      steps: [
        { text: "Wash and soak the grain or pulses.", minutes: null },
        { text: "Pressure cook with water and a pinch of turmeric for 3 whistles.", minutes: 12 },
        { text: "Heat the oil, splutter mustard seeds and curry leaves, add the vegetables and cook covered.", minutes: 8 },
        { text: "Mix everything, check salt, and serve one portion.", minutes: null },
      ],
      healthySwaps: ["2 tsp oil instead of 2 tbsp", "Double the vegetables", "Less salt; add lemon or curry leaves for flavour"],
      perServing: { calories: kcal, proteinG: Math.round(meal.proteinG), carbsG: Math.round((kcal * 0.5) / 4), fatG: Math.round((kcal * 0.25) / 9), fiberG: 6 },
      healthNotes: [
        `Sample recipe for ${meal.dish} (demo).`,
        ...(ctx.labs?.constraints.includes("low_gi") ? ["Pair with plenty of vegetables to slow the rise in blood sugar."] : []),
      ],
    };
  },

  companionReply(ctx: UserContext, history: ChatTurn[]) {
    const last = history.at(-1)?.content ?? "";
    const slot = nextMealSlot(ctx);
    const a = allowanceFor(ctx.allowances, slot);
    const budget = a.budget !== null ? ` and about ₹${a.budget}` : "";
    const pick =
      slot === "snack"
        ? "a handful of roasted chana and a black chaya: crunchy, high protein, about ₹20 from any bakery"
        : ctx.labs?.constraints.includes("low_gi")
          ? "a bowl of sprouts chaat with lime: high fibre, kind to your sugar levels, about ₹40 from any chaat stall or 10 minutes at home"
          : "puttu with kadala curry: protein, fibre, and very Kerala, about ₹60 at a local hotel or ₹25 to make at home";
    const text =
      `Okay ${ctx.profile.name}, quick consult. ` +
      `You asked: "${last.slice(0, 100)}". ` +
      `For ${slot} you've got roughly ${a.calories} kcal${budget} to play with, so let's not spend the whole day's budget on one plate. ` +
      `My pick: ${pick}. ` +
      "(Sample answer.)";    return streamText(text);
  },

  async suggestDelivery(ctx, tools, req): Promise<DeliveryResult> {
    // Exercise the delivery connection so demo mode shows whether it works.
    const search = tools.list.find((t) => /search/i.test(t.name));
    if (search) await tools.call(search.name, { query: req.craving || "healthy meals" });
    const remaining = allowanceFor(ctx.allowances, req.slot).budget ?? 200;
    return {
      notes: "Sample suggestions (demo).",
      suggestions: [
        {
          restaurant: "Green Leaf Kitchen (sample)",
          dishes: [
            { name: "Grilled paneer tikka bowl", quantity: 1, price: Math.round(remaining * 0.55) },
            { name: "Cucumber raita", quantity: 1, price: 40 },
          ],
          totalPrice: Math.round(remaining * 0.55) + 40 + 25,
          estimatedCalories: 520,
          estimatedProteinG: 32,
          estimatedCarbsG: 38,
          estimatedFatG: 24,
          deliveryTimeMin: 30,
          rating: 4.3,
          area: "Kakkanad, 2.1 km",
          why: "High protein, grilled not fried, and within your budget.",
          cautions: "Ask for less oil.",
        },
        {
          restaurant: "Malabar Meals (sample)",
          dishes: [{ name: "Kerala fish curry meals (red rice)", quantity: 1, price: Math.round(remaining * 0.7) }],
          totalPrice: Math.round(remaining * 0.7) + 25,
          estimatedCalories: 680,
          estimatedProteinG: 30,
          estimatedCarbsG: 85,
          estimatedFatG: 20,
          deliveryTimeMin: 40,
          rating: 4.1,
          area: "Edappally, 3.4 km",
          why: "Regional, red rice is lower GI, fish gives omega-3.",
          cautions: "Skip the papadam and pickle.",
        },
      ],
    };
  },
};
