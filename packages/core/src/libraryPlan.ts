import { SLOT_SHARE, type CoreSlot } from "./allowance";
import { KERALA_FOODS, type LibraryFood } from "./foods";
import type { DietType, MealPlan, PlannedMeal } from "./schemas";

/**
 * A 7-day plan built only from FitEat's Kerala food library (no AI): used when the AI is
 * unavailable or fails, so "Create my plan" always works. Each meal is a familiar Kerala
 * combination, filtered by diet and allergies and scaled to that meal's calorie share.
 */
type Combo = [id: string, servings: number][];

const COMBOS: Record<CoreSlot, Combo[]> = {
  breakfast: [
    [["puttu", 1], ["kadala-curry", 1]],
    [["appam", 2], ["veg-stew", 1]],
    [["idiyappam", 2], ["egg-curry", 1]],
    [["idli", 3], ["sambar", 1]],
    [["ragi-dosa", 2], ["sambar", 1]],
    [["upma", 1], ["boiled-egg", 1]],
    [["oats-porridge", 1], ["nendran-banana", 0.5]],
    [["ragi-puttu", 1], ["kadala-curry", 1]],
  ],
  lunch: [
    [["matta-rice", 1], ["sambar", 1], ["cabbage-thoran", 1], ["fish-curry", 1]],
    [["matta-rice", 1], ["parippu", 1], ["beans-thoran", 1], ["curd", 1]],
    [["chapati", 2], ["chicken-curry", 1], ["cheera-thoran", 1]],
    [["matta-rice", 1], ["avial", 1], ["pulissery", 1], ["egg-roast", 1]],
    [["kappa", 1], ["fish-curry", 1], ["cabbage-thoran", 1]],
    [["matta-rice", 1], ["olan", 1], ["erissery", 1], ["buttermilk", 1]],
    [["chapati", 2], ["kadala-curry", 1], ["cheera-thoran", 1]],
    [["matta-rice", 1], ["sambar", 1], ["kootu-curry", 1], ["meen-pollichathu", 1]],
  ],
  snack: [
    [["sprouts", 1]],
    [["nendran-banana", 1]],
    [["buttermilk", 1], ["sprouts", 0.5]],
    [["tender-coconut", 1], ["boiled-egg", 1]],
    [["curd", 1], ["nendran-banana", 0.5]],
  ],
  dinner: [
    [["chapati", 2], ["veg-stew", 1]],
    [["idiyappam", 2], ["fish-curry", 1]],
    [["ragi-dosa", 2], ["sambar", 1]],
    [["chapati", 2], ["egg-curry", 1]],
    [["kanji", 1], ["cheera-thoran", 1]],
    [["dosa", 2], ["sambar", 1]],
    [["appam", 2], ["chicken-curry", 1]],
    [["chapati", 2], ["parippu", 1], ["beans-thoran", 1]],
  ],
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAIRY = new Set(["curd", "buttermilk", "oats-porridge", "pulissery", "tea", "coffee"]);
// Rough home-cooking cost per kcal by food type, in rupees (planning estimate).
const COST_PER_KCAL = { veg: 0.07, egg: 0.09, fish: 0.16, meat: 0.18 };

function allowed(food: LibraryFood, diet: DietType, allergies: string[]): boolean {
  const t = new Set(food.tags);
  const meat = t.has("meat"), fish = t.has("fish"), egg = t.has("egg");
  if ((diet === "vegetarian" || diet === "jain") && (meat || fish || egg)) return false;
  if (diet === "vegan" && (meat || fish || egg || DAIRY.has(food.id))) return false;
  if (diet === "eggetarian" && (meat || fish)) return false;
  if (diet === "pescatarian" && meat) return false;
  if (diet === "halal" && food.id === "pork") return false;
  const text = `${food.name} ${(food.keywords ?? []).join(" ")}`.toLowerCase();
  return !allergies.some((a) => a.trim() && text.includes(a.trim().toLowerCase()));
}

const round = (n: number) => Math.round(n * 10) / 10;
const halfSteps = (n: number) => Math.max(0.5, Math.round(n * 2) / 2);

export function libraryPlan(opts: {
  targetCalories: number;
  dietType: DietType;
  allergies: string[];
  /** Low-GI from labs: rice portions are trimmed a little. */
  lowGi?: boolean;
}): MealPlan {
  const byId = new Map(KERALA_FOODS.map((f) => [f.id, f]));
  const usable = (combo: Combo) => combo.every(([id]) => byId.has(id) && allowed(byId.get(id)!, opts.dietType, opts.allergies));
  const pools = Object.fromEntries(
    (Object.keys(COMBOS) as CoreSlot[]).map((slot) => {
      const ok = COMBOS[slot].filter(usable);
      return [slot, ok.length ? ok : COMBOS[slot].map((c) => c.filter(([id]) => byId.has(id) && allowed(byId.get(id)!, opts.dietType, opts.allergies))).filter((c) => c.length)];
    }),
  ) as Record<CoreSlot, Combo[]>;

  const meal = (slot: CoreSlot, day: number): PlannedMeal | null => {
    const pool = pools[slot];
    if (!pool.length) return null;
    const combo = pool[(day * (slot === "snack" ? 1 : 3) + (slot === "dinner" ? 2 : 0)) % pool.length]!;
    const target = opts.targetCalories * SLOT_SHARE[slot];
    const base = combo.reduce((s, [id, n]) => s + byId.get(id)!.calories * n, 0);
    const scale = base > 0 ? target / base : 1;
    let kcal = 0, p = 0, c = 0, fat = 0, fib = 0, cost = 0;
    const parts: string[] = [];
    const portions: string[] = [];
    for (const [id, n0] of combo) {
      const food = byId.get(id)!;
      let n = halfSteps(n0 * scale);
      if (opts.lowGi && (id === "matta-rice" || id === "white-rice")) n = Math.max(0.5, n - 0.5);
      kcal += food.calories * n; p += food.proteinG * n; c += food.carbsG * n; fat += food.fatG * n; fib += food.fiberG * n;
      const kind = food.tags.includes("meat") ? "meat" : food.tags.includes("fish") ? "fish" : food.tags.includes("egg") ? "egg" : "veg";
      cost += food.calories * n * COST_PER_KCAL[kind];
      parts.push(food.name);
      portions.push(`${n === 1 ? "" : `${n} × `}${food.portion} ${food.name.toLowerCase()}`.trim());
    }
    const hasFish = combo.some(([id]) => byId.get(id)!.tags.includes("fish"));
    return {
      slot,
      dish: parts.join(" + "),
      portion: portions.join("; "),
      calories: Math.round(kcal),
      proteinG: round(p),
      carbsG: round(c),
      fatG: round(fat),
      fiberG: round(fib),
      why: `A familiar Kerala ${slot} sized to about ${Math.round(target)} kcal, this meal's share of your day.`,
      estimatedCost: Math.round(cost / 5) * 5,
      whereToGet: hasFish ? "Any kirana store and vegetable market; fish from the local fish market" : "Any kirana store and vegetable market",
      eatOutWhere: null,
      eatOutPrice: null,
    };
  };

  return {
    notes: `Built from FitEat's Kerala food library to about ${Math.round(opts.targetCalories)} kcal a day. Values are approximate.`,
    days: DAYS.map((day, i) => ({
      day,
      meals: (Object.keys(COMBOS) as CoreSlot[]).map((slot) => meal(slot, i)).filter((m): m is PlannedMeal => m !== null),
    })),
  };
}
