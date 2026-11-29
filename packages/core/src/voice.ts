import type { MealSlot } from "./schemas";

/**
 * Pulls the meal and the price out of a spoken meal log (English or Malayalam), e.g.
 * "two puttu and kadala curry for breakfast, 60 rupees" → breakfast, ₹60.
 */
const SLOT_WORDS: [MealSlot, RegExp][] = [
  ["late_night", /\b(late night|late-night|midnight)\b|പാതിരാ/i],
  ["mid_morning", /\b(mid[- ]?morning|elevenses)\b|പതിനൊന്ന് മണി/i],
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
  /** "yesterday" when the user says so ("last night", "yesterday", "ഇന്നലെ"). */
  when: "yesterday" | null;
}

const YESTERDAY = /\b(yesterday|last night)\b|ഇന്നലെ/i;

export function parseSpokenMeal(raw: string): SpokenMeal {
  const text = raw.replace(/\s+/g, " ").trim();
  const slot = SLOT_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
  const m = text.match(PRICE);
  const cost = m ? Number(m[1] ?? m[2]) : null;
  const when = YESTERDAY.test(text) ? "yesterday" : null;
  // "last night" means dinner unless another meal was named.
  return { text, slot: slot ?? (/\blast night\b/i.test(text) ? "dinner" : null), cost: cost && cost > 0 ? cost : null, when };
}
