import type { MealSlot } from "./schemas";

/**
 * Pulls the meal and the price out of a spoken meal log (English or Malayalam), e.g.
 * "two puttu and kadala curry for breakfast, 60 rupees" → breakfast, ₹60.
 */
const SLOT_WORDS: [MealSlot, RegExp][] = [
  ["breakfast", /\b(breakfast|morning)\b|പ്രാതൽ|പ്രഭാതഭക്ഷണം|രാവിലെ/i],
  ["lunch", /\b(lunch|noon)\b|ഉച്ച/i],
  ["snack", /\b(snack|snacks|evening tea|tea time|chaya)\b|ചായ|പലഹാരം|വൈകുന്നേരം|ലഘുഭക്ഷണം/i],
  ["dinner", /\b(dinner|supper|night)\b|അത്താഴം|രാത്രി/i],
];

const PRICE = /(?:₹|\brs\.?|\binr)\s*(\d{1,5})|(\d{1,5})\s*(?:rupees|rupee|rs\b|bucks|രൂപ|രൂപയ്ക്ക്)/i;

export interface SpokenMeal {
  text: string;
  slot: MealSlot | null;
  cost: number | null;
}

export function parseSpokenMeal(raw: string): SpokenMeal {
  const text = raw.replace(/\s+/g, " ").trim();
  const slot = SLOT_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
  const m = text.match(PRICE);
  const cost = m ? Number(m[1] ?? m[2]) : null;
  return { text, slot, cost: cost && cost > 0 ? cost : null };
}
