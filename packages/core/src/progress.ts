import { MAX_GAIN_KG_PER_WEEK, MAX_LOSS_KG_PER_WEEK } from "./body";
import type { Goal } from "./schemas";

/**
 * Gamification: streaks, points, levels and badges, computed from the user's logs.
 *
 * Design rules (health first):
 * - Reward habits (logging, consistency, protein, budget), not eating less.
 * - An "on-target" day means within ±10% of the calorie target, never below it.
 * - Weight milestones only count when reached at a safe pace; otherwise the user gets a
 *   gentle slow-down message instead of a reward.
 */

export interface DayLog {
  /** Local date YYYY-MM-DD. */
  date: string;
  meals: number;
  calories: number;
  proteinG: number;
  cost: number;
}

export interface ProgressInput {
  /** Local date YYYY-MM-DD for "today". */
  today: string;
  days: DayLog[];
  /** Weigh-ins, any order. */
  weights: { date: string; weightKg: number }[];
  targets: { calories: number; proteinG: number; dailyBudget: number | null };
  goal: Goal;
  /** Weight when the goal was set (first weigh-in or profile weight). */
  startWeightKg: number;
  confirmedLabReports: number;
  plansCreated: number;
}

export interface Badge {
  id: string;
  emoji: string;
  title: string;
  description: string;
  earned: boolean;
  /** Progress towards the badge, for the "next badge" hint. */
  progress: { current: number; target: number };
}

export interface ProgressResult {
  streak: number;
  bestStreak: number;
  points: number;
  level: { number: number; name: string; floor: number; next: number };
  badges: Badge[];
  /** Goal progress 0..1 (null for maintain or no target). */
  goalProgress: number | null;
  /** Shown instead of a reward when weight changes faster than the safe pace. */
  paceWarning: string | null;
  /** The unearned badge closest to completion. */
  nextBadge: Badge | null;
}

const LEVELS = ["Sprout", "Seedling", "Sapling", "Grower", "Steady", "Strong", "Thriving", "Champion", "Master", "Legend"];
const POINTS_PER_LEVEL = 250;

const DAY_MS = 24 * 3600 * 1000;
const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`);
const addDays = (d: string, n: number) => new Date(toTime(d) + n * DAY_MS).toISOString().slice(0, 10);

/** Current streak (ending today, or yesterday if today isn't logged yet) and best streak. */
export function streaks(loggedDates: string[], today: string): { current: number; best: number } {
  const set = new Set(loggedDates);
  const sorted = [...set].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export const onCalorieTarget = (day: DayLog, target: number) =>
  day.meals >= 2 && day.calories >= target * 0.9 && day.calories <= target * 1.1;

export function computeProgress(input: ProgressInput): ProgressResult {
  const { days, targets, goal } = input;
  const logged = days.filter((d) => d.meals > 0);
  const { current, best } = streaks(
    logged.map((d) => d.date),
    input.today,
  );

  const weights = [...input.weights].sort((a, b) => a.date.localeCompare(b.date));
  const weighDays = new Set(weights.map((w) => w.date));
  const weighWeeks = new Set(weights.map((w) => Math.floor(toTime(w.date) / (7 * DAY_MS))));

  const onTargetDays = logged.filter((d) => onCalorieTarget(d, targets.calories));
  const proteinDays = logged.filter((d) => d.proteinG >= targets.proteinG * 0.9);
  const budgetDays =
    targets.dailyBudget === null ? [] : logged.filter((d) => d.cost > 0 && d.cost <= (targets.dailyBudget as number));
  const last7 = new Set(Array.from({ length: 7 }, (_, i) => addDays(input.today, -i)));
  const onTargetLast7 = onTargetDays.filter((d) => last7.has(d.date)).length;

  // Goal progress and safe pace
  const latest = weights.at(-1)?.weightKg ?? input.startWeightKg;
  let goalProgress: number | null = null;
  let paceWarning: string | null = null;
  let paceSafe = true;
  if (goal.type !== "maintain" && goal.targetWeightKg !== undefined) {
    const total = goal.targetWeightKg - input.startWeightKg;
    const done = latest - input.startWeightKg;
    goalProgress = total !== 0 && Math.sign(total) === Math.sign(done) ? Math.min(1, done / total) : 0;
    // Pace over the last ~2 weeks of weigh-ins.
    const recent = weights.filter((w) => toTime(w.date) >= toTime(input.today) - 14 * DAY_MS);
    if (recent.length >= 2) {
      const first = recent[0]!;
      const last = recent.at(-1)!;
      const weeks = Math.max(1, (toTime(last.date) - toTime(first.date)) / (7 * DAY_MS));
      const rate = (last.weightKg - first.weightKg) / weeks;
      if (goal.type === "lose" && rate < -MAX_LOSS_KG_PER_WEEK) {
        paceSafe = false;
        paceWarning = `You're losing about ${Math.abs(rate).toFixed(1)} kg a week, faster than the safe pace of ${MAX_LOSS_KG_PER_WEEK} kg. Please eat up to your daily target and check in with your doctor. Milestones will unlock at a steady pace.`;
      } else if (goal.type === "gain" && rate > MAX_GAIN_KG_PER_WEEK) {
        paceSafe = false;
        paceWarning = `You're gaining about ${rate.toFixed(1)} kg a week, faster than the healthy pace of ${MAX_GAIN_KG_PER_WEEK} kg. Focus on balanced meals and check in with your doctor.`;
      }
    }
  }

  const milestone = (fraction: number) => goalProgress !== null && goalProgress >= fraction && paceSafe;
  const word = goal.type === "gain" ? "gain" : "loss";
  const badge = (id: string, emoji: string, title: string, description: string, current: number, target: number, earned = current >= target): Badge => ({
    id,
    emoji,
    title,
    description,
    earned,
    progress: { current: Math.min(current, target), target },
  });

  const badges: Badge[] = [
    badge("first_meal", "🍽️", "First bite", "Log your first meal.", logged.length ? 1 : 0, 1),
    badge("streak_3", "🔥", "On a roll", "Log meals 3 days in a row.", best, 3),
    badge("streak_7", "📅", "Week warrior", "Log meals 7 days in a row.", best, 7),
    badge("streak_30", "🏆", "Habit hero", "Log meals 30 days in a row.", best, 30),
    badge("balanced_week", "⚖️", "Balanced week", "Stay within ±10% of your calorie target on 5 of the last 7 days.", onTargetLast7, 5),
    badge("protein_pro", "💪", "Protein pro", "Reach your protein goal on 5 days.", proteinDays.length, 5),
    ...(targets.dailyBudget !== null
      ? [badge("budget_keeper", "💰", "Budget keeper", "Stay within your daily food budget on 7 days you recorded costs.", budgetDays.length, 7)]
      : []),
    badge("first_weigh_in", "⚖", "Checked in", "Log your weight.", weighDays.size ? 1 : 0, 1),
    badge("weekly_weigh_in", "📈", "Steady tracker", "Weigh in during 4 different weeks.", weighWeeks.size, 4),
    badge("lab_aware", "🩺", "Know your numbers", "Add and confirm a blood report.", input.confirmedLabReports, 1),
    badge("planner", "🗓️", "Planner", "Create your weekly meal plan.", input.plansCreated, 1),
  ];
  if (goalProgress !== null) {
    const pct = Math.round(goalProgress * 100);
    badges.push(
      badge("goal_25", "🌱", "Quarter way", `Reach 25% of your weight ${word} goal at a safe pace.`, pct, 25, milestone(0.25)),
      badge("goal_50", "🌿", "Halfway there", `Reach 50% of your weight ${word} goal at a safe pace.`, pct, 50, milestone(0.5)),
      badge("goal_75", "🌳", "Almost there", `Reach 75% of your weight ${word} goal at a safe pace.`, pct, 75, milestone(0.75)),
      badge("goal_100", "🎉", "Goal reached", `Reach your target weight at a safe pace.`, pct, 100, milestone(1)),
    );
  }

  const cappedMeals = logged.reduce((s, d) => s + Math.min(d.meals, 4), 0);
  const earnedCount = badges.filter((b) => b.earned).length;
  const points =
    cappedMeals * 10 +
    weighDays.size * 20 +
    onTargetDays.length * 15 +
    proteinDays.length * 10 +
    budgetDays.length * 10 +
    earnedCount * 50;
  const levelIndex = Math.min(LEVELS.length - 1, Math.floor(points / POINTS_PER_LEVEL));
  const nextBadge =
    badges
      .filter((b) => !b.earned)
      .sort((a, b) => b.progress.current / b.progress.target - a.progress.current / a.progress.target)[0] ?? null;

  return {
    streak: current,
    bestStreak: best,
    points,
    level: {
      number: levelIndex + 1,
      name: LEVELS[levelIndex]!,
      floor: levelIndex * POINTS_PER_LEVEL,
      next: (levelIndex + 1) * POINTS_PER_LEVEL,
    },
    badges,
    goalProgress,
    paceWarning,
    nextBadge,
  };
}

/** Local calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(d: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
