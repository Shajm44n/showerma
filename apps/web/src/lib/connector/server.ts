import {
  allowanceFor,
  slotForHour,
  DeliverySuggestionSchema,
  formatMoney,
  GroceryListSchema,
  listTotal,
  matchItem,
  toBuy,
  MealSlot,
  rankDeliverySuggestions,
  sumNutrients,
} from "@fiteat/core";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { buildUserContext, contextToPrompt, userTimeZone, type UserContext } from "../context";
import { db } from "../db";

const DISCLAIMER =
  "FitEat data and any food suggestions are AI-assisted estimates, not medical advice. The user should confirm health decisions with their doctor or a registered dietitian.";

const INSTRUCTIONS = `FitEat is the user's personal nutrition companion app. Use it to personalise food help:
1. Before suggesting food, call get_today_status (calories, macros and budget left today) and get_food_profile (diet, allergies, region, blood-report diet constraints).
2. If the user has a food delivery connector (e.g. Zomato or Swiggy), search it for dishes that fit the remaining calories and budget, respect allergies and the diet constraints, and prefer grilled/steamed/whole-grain options. Use real prices and restaurants from the delivery app; never invent them.
3. Call save_food_suggestions with your best 1-3 picks (with prices, restaurant area and estimated nutrition) so they appear in the FitEat app.
4. If the user says they ate or ordered something, call log_meal so it counts toward their day and budget.
5. For groceries: call get_grocery_list, search each item in the user's grocery app (e.g. Swiggy Instamart), then call save_grocery_prices with the real products and prices. Never check out; the user places the order themselves.
Always remind the user that suggestions are AI estimates and to consult their doctor or dietitian for medical questions. Never place orders unless the user explicitly asks you to in the delivery app itself.`;

function todayStatus(ctx: UserContext) {
  const cal = ctx.today.progress.find((p) => p.key === "calories");
  const left = (key: string) => {
    const p = ctx.today.progress.find((x) => x.key === key);
    return p ? Math.max(0, Math.round(p.target - p.eaten)) : null;
  };
  const b = ctx.budget;
  return {
    date: new Date().toISOString().slice(0, 10),
    calories: { target: cal?.target ?? 0, eaten: cal?.eaten ?? 0, left: left("calories") },
    macrosLeftG: { protein: left("proteinG"), carbs: left("carbsG"), fat: left("fatG"), fibre: left("fiberG") },
    budget:
      b.daily === null
        ? { set: false, currency: b.currency }
        : { set: true, currency: b.currency, daily: b.daily, spent: b.spentToday, left: b.remaining },
    mealsLoggedToday: ctx.today.meals,
    perMeal: ctx.allowances.map((a) => ({
      meal: a.slot,
      eaten: a.logged,
      caloriesAllowed: a.calories,
      budgetAllowed: a.budget,
      usualShare: { calories: a.plannedCalories, budget: a.plannedBudget },
    })),
    rule: "Suggest food for one meal within that meal's allowance (perMeal), never the whole day's remaining calories or budget.",
    disclaimer: DISCLAIMER,
  };
}

const text = (obj: unknown) => ({ content: [{ type: "text" as const, text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] });

/** A FitEat MCP server bound to one user (identified by their connector key). */
export function buildFitEatMcpServer(userId: string) {
  const server = new McpServer({ name: "fiteat", version: "0.1.0" }, { instructions: INSTRUCTIONS });

  async function ctxOrError() {
    const ctx = await buildUserContext(userId);
    if (!ctx) throw new Error("The user has not finished their FitEat profile yet. Ask them to open the FitEat app and complete it.");
    return ctx;
  }

  server.registerTool(
    "get_today_status",
    {
      title: "Today's calories and budget left",
      description: "Calories, macros and food budget the user has left today, and the meals they have logged so far.",
      annotations: { readOnlyHint: true },
    },
    async () => text(todayStatus(await ctxOrError())),
  );

  server.registerTool(
    "get_food_profile",
    {
      title: "Food profile and health constraints",
      description:
        "The user's region, cuisines, diet type, allergies, dislikes, goal, daily targets and diet constraints derived from their blood report. Use it to filter food suggestions.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const ctx = await ctxOrError();
      return text(`${contextToPrompt(ctx)}\n\n${DISCLAIMER}`);
    },
  );

  server.registerTool(
    "get_meal_plan",
    {
      title: "Weekly meal plan",
      description: "The user's current FitEat meal plan for a day (default today), with portions, calories, home cost and where to get each meal.",
      inputSchema: { day: z.string().optional().describe("Day name, e.g. Monday. Defaults to today.") },
      annotations: { readOnlyHint: true },
    },
    async ({ day }) => {
      const ctx = await ctxOrError();
      if (!ctx.plan) return text("The user has no meal plan yet. They can create one in the FitEat app (Plan tab).");
      const want = (day ?? new Date().toLocaleDateString("en", { weekday: "long" })).toLowerCase();
      const d = ctx.plan.days.find((x) => x.day.toLowerCase() === want) ?? ctx.plan.days[0];
      return text({ ...d, currency: ctx.profile.currency, disclaimer: DISCLAIMER });
    },
  );

  server.registerTool(
    "save_food_suggestions",
    {
      title: "Send food suggestions to FitEat",
      description:
        "Save 1-5 food or delivery suggestions (e.g. found on Zomato or Swiggy) so they appear in the user's FitEat app, where they are checked against their budget, calories and allergies. Use real restaurant names and prices from the delivery app.",
      inputSchema: {
        source: z.enum(["zomato", "swiggy", "other"]).describe("Where the suggestions come from"),
        slot: MealSlot.optional(),
        notes: z.string().max(1000).optional(),
        suggestions: z
          .array(
            z.object({
              restaurant: z.string(),
              area: z.string().optional().describe("Locality or distance"),
              dishes: z.array(z.object({ name: z.string(), quantity: z.number().int().min(1).default(1), price: z.number().min(0) })).min(1),
              totalPrice: z.number().min(0).describe("Total including fees if known, in the user's currency"),
              estimatedCalories: z.number().min(0),
              estimatedProteinG: z.number().min(0),
              estimatedCarbsG: z.number().min(0),
              estimatedFatG: z.number().min(0),
              deliveryTimeMin: z.number().min(0).optional(),
              rating: z.number().min(0).max(5).optional(),
              why: z.string().describe("How it fits the user's goal, budget and health"),
              cautions: z.string().optional(),
            }),
          )
          .min(1)
          .max(5),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async ({ source, slot, notes, suggestions }) => {
      const ctx = await ctxOrError();
      const clean = suggestions.map((s) =>
        DeliverySuggestionSchema.parse({
          ...s,
          area: s.area ?? null,
          deliveryTimeMin: s.deliveryTimeMin ?? null,
          rating: s.rating ?? null,
          cautions: s.cautions ?? "",
        }),
      );
      await db.externalSuggestion.create({
        data: { userId, source, slot: slot ?? null, suggestions: clean, notes: notes ?? "" },
      });
      // Check against this meal's allowance (by the given slot, or the time of day).
      const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: userTimeZone(ctx.profile) }));
      const allowance = allowanceFor(ctx.allowances, slot ?? slotForHour(hour));
      const ranked = rankDeliverySuggestions(clean, {
        remainingBudget: allowance.budget,
        remainingCalories: allowance.calories,
        allergies: ctx.profile.allergies,
      });
      return text({
        saved: clean.length,
        shownIn: "FitEat app → Order food → From Claude",
        checks: ranked.map((r) => ({
          restaurant: r.restaurant,
          price: formatMoney(r.totalPrice, ctx.profile.currency),
          withinBudget: r.withinBudget,
          fitsCalories: r.withinCalories,
          allergenWarnings: r.allergenWarnings,
        })),
        disclaimer: DISCLAIMER,
      });
    },
  );

  server.registerTool(
    "log_meal",
    {
      title: "Log a meal in FitEat",
      description: "Log something the user ate or ordered, so it counts toward today's calories and budget. Only call this when the user says they ate or ordered it.",
      inputSchema: {
        slot: MealSlot,
        title: z.string().min(1).max(120),
        calories: z.number().min(0).max(5000),
        proteinG: z.number().min(0).max(500),
        carbsG: z.number().min(0).max(1000),
        fatG: z.number().min(0).max(500),
        fiberG: z.number().min(0).max(200).optional(),
        cost: z.number().min(0).optional().describe("What the user paid, in their currency"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async (m) => {
      const ctx = await ctxOrError();
      const items = [{ name: m.title, portion: "as eaten", calories: m.calories, proteinG: m.proteinG, carbsG: m.carbsG, fatG: m.fatG, fiberG: m.fiberG ?? 0 }];
      await db.meal.create({
        data: { userId, slot: m.slot, title: m.title, items, cost: m.cost ?? null, ...sumNutrients(items) },
      });
      const after = await buildUserContext(userId);
      return text({ logged: m.title, today: after ? todayStatus(after) : todayStatus(ctx) });
    },
  );

  server.registerTool(
    "get_grocery_list",
    {
      title: "This week's grocery list",
      description:
        "Items the user still needs to buy for their FitEat meal plan this week (things they already have are left out), with quantities, estimated prices, diet type, allergies and weekly budget.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const ctx = await ctxOrError();
      const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      const list = GroceryListSchema.safeParse(latest?.grocery);
      if (!list.success) return text("The user has no grocery list yet. They can make one in the FitEat app: Plan → Weekly grocery list.");
      const pantry = await db.pantryItem.findMany({ where: { userId }, select: { name: true } });
      const items = toBuy(list.data, pantry.map((p) => p.name));
      const p = ctx.profile;
      return text({
        location: [p.region, p.country].filter(Boolean).join(", "),
        dietType: p.dietType,
        allergies: p.allergies,
        currency: p.currency,
        weeklyBudget: p.dailyBudget ? p.dailyBudget * 7 : null,
        items: items.map((i) => ({ name: i.name, quantity: i.quantity, estimatedPrice: i.estimatedCost })),
        estimatedTotal: listTotal(items),
        note: "Choose healthy options: whole grains, no added sugar, no fried or maida-heavy snacks. Do not place the order.",
        disclaimer: DISCLAIMER,
      });
    },
  );

  server.registerTool(
    "save_grocery_prices",
    {
      title: "Send grocery prices to FitEat",
      description:
        "Save real products and prices found in a grocery app (e.g. Swiggy Instamart) for items on the user's FitEat grocery list, so the app shows the real total. Use the item names from get_grocery_list.",
      inputSchema: {
        source: z.string().min(1).max(40).describe("Store name, e.g. Swiggy Instamart"),
        items: z
          .array(
            z.object({
              item: z.string().describe("Item name from get_grocery_list"),
              product: z.string().describe("Product and pack size, e.g. 'Double Horse Matta Rice 5 kg'"),
              price: z.number().min(0).describe("Price in the user's currency"),
              url: z.string().url().optional(),
            }),
          )
          .min(1)
          .max(60),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ source, items }) => {
      const ctx = await ctxOrError();
      const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      const list = GroceryListSchema.safeParse(latest?.grocery);
      if (!latest || !list.success) return text("The user has no grocery list yet.");
      const next = list.data.items.map((i) => ({ ...i }));
      const unmatched: string[] = [];
      for (const f of items) {
        const idx = matchItem(next, f.item);
        if (idx < 0) unmatched.push(f.item);
        else next[idx] = { ...next[idx]!, found: { product: f.product, price: f.price, source, url: f.url ?? null } };
      }
      const updated = { ...list.data, items: next };
      await db.mealPlan.update({ where: { id: latest.id }, data: { grocery: updated } });
      const pantry = await db.pantryItem.findMany({ where: { userId }, select: { name: true } });
      return text({
        saved: items.length - unmatched.length,
        unmatched,
        totalToBuy: formatMoney(listTotal(toBuy(updated, pantry.map((p) => p.name))), ctx.profile.currency),
        shownIn: "FitEat app → Plan → Weekly grocery list",
        reminder: "The user checks out in the store app themselves.",
      });
    },
  );

  return server;
}
