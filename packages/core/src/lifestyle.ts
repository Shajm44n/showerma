/**
 * Activity calories, feast/occasion guidance, GLP-1 tips and lab re-test timing.
 * Rule-based, deterministic and reviewable; general guidance, not medical advice.
 */

// ---------------------------------------------------------------------------
// Activity

export const ACTIVITIES = {
  walk: { label: "Walking", ml: "നടത്തം", met: 3.5 },
  brisk_walk: { label: "Brisk walking", ml: "വേഗത്തിലുള്ള നടത്തം", met: 4.3 },
  run: { label: "Running", ml: "ഓട്ടം", met: 8.0 },
  cycle: { label: "Cycling", ml: "സൈക്ലിംഗ്", met: 6.0 },
  yoga: { label: "Yoga", ml: "യോഗ", met: 2.5 },
  gym: { label: "Gym / strength", ml: "ജിം", met: 5.0 },
  swim: { label: "Swimming", ml: "നീന്തൽ", met: 6.0 },
  sport: { label: "Football / badminton", ml: "കളി", met: 7.0 },
  housework: { label: "Housework / gardening", ml: "വീട്ടുജോലി", met: 3.0 },
  dance: { label: "Dance / Zumba", ml: "നൃത്തം", met: 5.5 },
} as const;
export type ActivityKind = keyof typeof ACTIVITIES;

/** Calories burned, using MET × body weight × hours (excluding resting energy already in TDEE). */
export function activityCalories(kind: ActivityKind, minutes: number, weightKg: number): number {
  const met = ACTIVITIES[kind].met;
  return Math.round(Math.max(0, met - 1) * weightKg * (minutes / 60));
}

/**
 * Extra calories to allow today for logged exercise. Only half is added back, because
 * activity estimates run high and eating back all of it slows weight loss.
 */
export function activityBonus(burnedToday: number): number {
  return Math.round(Math.min(burnedToday, 800) * 0.5);
}

// ---------------------------------------------------------------------------
// Feasts and occasions

export const OCCASIONS = {
  feast: { label: "Sadya / big feast", ml: "സദ്യ" },
  wedding: { label: "Wedding / function", ml: "കല്യാണം" },
  party: { label: "Party / eating out", ml: "പാർട്ടി" },
  birthday: { label: "Birthday / cake day", ml: "പിറന്നാൾ" },
  trip: { label: "Trip / travel day", ml: "യാത്ര" },
} as const;
export type OccasionKind = keyof typeof OCCASIONS;

export interface OccasionTips {
  before: string[];
  onTheDay: string[];
  after: string[];
}

const COMMON_AFTER = [
  "Back to your usual plan at the next meal: no skipping meals to make up.",
  "Drink plenty of water and add a 20 to 30 minute walk.",
];

export function occasionTips(kind: OccasionKind, opts: { lowGi?: boolean; onGlp1?: boolean } = {}): OccasionTips {
  const sugar = opts.lowGi ? "Your sugar markers are raised: take a smaller payasam portion, after the meal, not on an empty stomach." : "Enjoy one portion of payasam, after the meal.";
  const glp = opts.onGlp1 ? ["On a GLP-1 medicine, eat slowly and stop at the first sign of fullness; rich food can cause nausea."] : [];
  const tips: Record<OccasionKind, OccasionTips> = {
    feast: {
      before: ["Have a light breakfast (idli or puttu with kadala) so you don't arrive starving.", "Keep dinner the day before light."],
      onTheDay: ["Start with the vegetables: thoran, avial, olan, then sambar.", "Take rice once, not twice; go easy on papadam, chips and sharkara upperi.", sugar, ...glp],
      after: COMMON_AFTER,
    },
    wedding: {
      before: ["Don't skip meals before the function; have a small protein snack."],
      onTheDay: ["Start with vegetables and salad; one helping of biryani or sadya.", "Choose one sweet.", ...glp],
      after: COMMON_AFTER,
    },
    birthday: {
      before: ["Eat your normal meals; don't save up calories for the cake."],
      onTheDay: ["One slice of cake, enjoyed slowly; skip the second helping of fried snacks.", "Fill up on the savoury, protein-rich dishes first.", ...glp],
      after: COMMON_AFTER,
    },
    trip: {
      before: ["Pack fruit, roasted chana or peanuts and a water bottle."],
      onTheDay: ["At highway hotels pick meals, appam with egg curry or chapati with dal over fried snacks.", "Keep sweet drinks to one; carry water.", ...glp],
      after: COMMON_AFTER,
    },
    party: {
      before: ["Eat a small high-protein snack before you go."],
      onTheDay: ["Choose grilled or tandoori items; share fried starters.", "Alternate any drink with water.", ...glp],
      after: COMMON_AFTER,
    },
  };
  return tips[kind];
}

// ---------------------------------------------------------------------------
// GLP-1 companion

export const GLP1_TIPS = [
  "Eat protein first at every meal (egg, fish, chicken, dal, paneer, curd) to protect your muscles.",
  "Smaller, more frequent meals help with nausea; avoid very oily or fried food.",
  "Drink water through the day; constipation and dehydration are common.",
  "Don't drop below your daily calorie target, even if you're not hungry.",
  "Add strength exercise 2 to 3 times a week to keep muscle.",
  "Your doctor manages the medicine and dose; FitEat only helps with food.",
];

// ---------------------------------------------------------------------------
// Blood test re-checks

/** Recommended re-test gap: 3 months when something is out of range, else 6 months. */
export function nextLabDue(lastTestDate: string, anythingAbnormal: boolean): string {
  const d = new Date(`${lastTestDate.slice(0, 10)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + (anythingAbnormal ? 3 : 6));
  return d.toISOString().slice(0, 10);
}

/** Days until a date (negative = overdue), comparing local calendar dates. */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}
