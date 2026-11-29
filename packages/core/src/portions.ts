import type { FoodItem } from "./schemas";

/**
 * Portions and sharing: scale a whole meal ("I had half", "shared between 3", "double"),
 * without asking the AI.
 */
export const PORTION_PRESETS: { label: string; factor: number }[] = [
  { label: "¼", factor: 0.25 },
  { label: "⅓", factor: 1 / 3 },
  { label: "½", factor: 0.5 },
  { label: "¾", factor: 0.75 },
  { label: "1½×", factor: 1.5 },
  { label: "2×", factor: 2 },
];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Scales every item's nutrition and notes the change in its portion text. */
export function scaleItems(items: FoodItem[], factor: number): FoodItem[] {
  if (!(factor > 0) || factor === 1) return items;
  const label = factor === 0.5 ? "half" : factor === 0.25 ? "quarter" : Math.abs(factor - 1 / 3) < 0.01 ? "one third" : `${r1(factor)}×`;
  return items.map((i) => ({
    ...i,
    portion: `${label} of ${i.portion}`.replace(/^(half|quarter|one third|[\d.]+×) of (half|quarter|one third|[\d.]+×) of /, "$1 of "),
    calories: Math.round(i.calories * factor),
    proteinG: r1(i.proteinG * factor),
    carbsG: r1(i.carbsG * factor),
    fatG: r1(i.fatG * factor),
    fiberG: r1((i.fiberG ?? 0) * factor),
  }));
}

const WORDS: [RegExp, number][] = [
  [/\b(quarter|1\/4|one fourth)\b|¼|കാൽ/i, 0.25],
  [/\b(third|1\/3)\b|⅓/i, 1 / 3],
  [/\b(half|1\/2|halved)\b|½|പകുതി/i, 0.5],
  [/\b(three quarters?|3\/4)\b|¾/i, 0.75],
  [/\b(double|twice|two plates|2 plates|two servings|2x)\b/i, 2],
];

/**
 * Reads a portion correction: "I had only half", "shared with 2 friends" (→ ⅓),
 * "split between 4 of us" (→ ¼), "double". Returns null if it isn't a simple portion change.
 */
export function parsePortionCorrection(text: string): number | null {
  const t = text.toLowerCase();
  const shared = t.match(/shared?\s+(?:it\s+)?with\s+(\d+|one|two|three|four|five)\b/);
  const split = t.match(/(?:split|shared?)\s+(?:it\s+)?(?:between|among|by)\s+(\d+|two|three|four|five|six)\b/);
  const num = (w: string) => ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 } as Record<string, number>)[w] ?? Number(w);
  if (shared) return 1 / (num(shared[1]!) + 1);
  if (split) return 1 / num(split[1]!);
  for (const [re, f] of WORDS) if (re.test(t)) return f;
  return null;
}
