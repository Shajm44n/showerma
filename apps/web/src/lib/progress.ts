import { computeProgress, localDate, type DayLog, type ProgressResult } from "@fiteat/core";
import type { UserContext } from "./context";
import { userTimeZone } from "./context";
import { db } from "./db";

const HISTORY_DAYS = 120;

/** Gathers the user's logs (in their time zone) and computes streaks, points and badges. */
export async function loadProgress(userId: string, ctx: UserContext): Promise<ProgressResult & { newBadges: string[] }> {
  const tz = userTimeZone(ctx.profile);
  const since = new Date(new Date().getTime() - HISTORY_DAYS * 24 * 3600 * 1000);
  const [meals, weights, labs, plans, user] = await Promise.all([
    db.meal.findMany({ where: { userId, eatenAt: { gte: since } }, select: { eatenAt: true, calories: true, proteinG: true, cost: true } }),
    db.weightEntry.findMany({ where: { userId }, orderBy: { date: "asc" }, select: { date: true, weightKg: true } }),
    db.labReport.count({ where: { userId, confirmed: true } }),
    db.mealPlan.count({ where: { userId } }),
    db.user.findUnique({ where: { id: userId }, select: { seenBadges: true } }),
  ]);

  const byDay = new Map<string, DayLog>();
  for (const m of meals) {
    const date = localDate(m.eatenAt, tz);
    const d = byDay.get(date) ?? { date, meals: 0, calories: 0, proteinG: 0, cost: 0 };
    d.meals += 1;
    d.calories += m.calories;
    d.proteinG += m.proteinG;
    d.cost += m.cost ?? 0;
    byDay.set(date, d);
  }

  const result = computeProgress({
    today: localDate(new Date(), tz),
    days: [...byDay.values()],
    weights: weights.map((w) => ({ date: w.date.toISOString().slice(0, 10), weightKg: w.weightKg })),
    targets: { calories: ctx.macros.calories, proteinG: ctx.macros.proteinG, dailyBudget: ctx.profile.dailyBudget ?? null },
    goal: ctx.profile.goal,
    startWeightKg: weights[0]?.weightKg ?? ctx.profile.weightKg,
    confirmedLabReports: labs,
    plansCreated: plans,
  });

  const seen = new Set(Array.isArray(user?.seenBadges) ? (user.seenBadges as string[]) : []);
  const newBadges = result.badges.filter((b) => b.earned && !seen.has(b.id)).map((b) => b.id);
  return { ...result, newBadges };
}

/** Marks badges as shown so the celebration appears only once. */
export async function markBadgesSeen(userId: string, ids: string[]) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { seenBadges: true } });
  const seen = new Set(Array.isArray(user?.seenBadges) ? (user.seenBadges as string[]) : []);
  ids.forEach((id) => seen.add(id));
  await db.user.update({ where: { id: userId }, data: { seenBadges: [...seen] } });
}
