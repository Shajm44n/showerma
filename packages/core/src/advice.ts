import { z } from "zod";

/**
 * "Help me pick": dishes read from photos of a menu, a food counter or a delivery-app
 * screenshot, rated for this user. AI suggests; these rules check fit and allergens.
 */
export const Verdict = z.enum(["best", "good", "okay", "skip"]);
export type Verdict = z.infer<typeof Verdict>;

export const FoodOptionSchema = z.object({
  name: z.string().min(1),
  /** Where it was seen, e.g. "Paragon · Swiggy", "Menu: Mains", "Photo 2". */
  source: z.string().nullable().default(null),
  /** Price as shown, in the user's currency; null if not visible. */
  price: z.number().min(0).max(100_000).nullable().default(null),
  calories: z.number().min(0).max(5000),
  proteinG: z.number().min(0).max(300),
  verdict: Verdict,
  why: z.string(),
  /** How to make it better: "ask for less oil", "skip the papadam", "half portion of rice". */
  tweak: z.string().nullable().default(null),
});
export type FoodOption = z.infer<typeof FoodOptionSchema>;

export const FoodAdviceSchema = z.object({
  /** One line on what the photos show. */
  seen: z.string(),
  options: z.array(FoodOptionSchema).max(12),
  /** The recommendation, possibly a combo, e.g. "Appam (2) with veg stew". */
  pick: z.string(),
  notes: z.string(),
});
export type FoodAdvice = z.infer<typeof FoodAdviceSchema>;

export interface RankedOption extends FoodOption {
  fitsCalories: boolean;
  fitsBudget: boolean;
  allergenWarnings: string[];
}

const ORDER: Record<Verdict, number> = { best: 0, good: 1, okay: 2, skip: 3 };

/** Adds fit checks against this meal's share, turns allergen dishes into "skip", and sorts best first. */
export function rankAdvice(
  options: FoodOption[],
  share: { calories: number; budget: number | null },
  allergies: string[],
): RankedOption[] {
  const allergens = allergies.map((a) => a.trim().toLowerCase()).filter(Boolean);
  return options
    .map((o) => {
      const text = `${o.name} ${o.source ?? ""}`.toLowerCase();
      const allergenWarnings = allergens.filter((a) => text.includes(a));
      const fitsCalories = o.calories <= share.calories * 1.1 + 30;
      const fitsBudget = share.budget === null || o.price === null || o.price <= share.budget;
      const verdict: Verdict = allergenWarnings.length ? "skip" : o.verdict;
      return { ...o, verdict, fitsCalories, fitsBudget, allergenWarnings };
    })
    .sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || Number(b.fitsCalories) - Number(a.fitsCalories) || b.proteinG - a.proteinG);
}
