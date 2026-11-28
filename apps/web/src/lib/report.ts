import { localDate } from "@fiteat/core";
import { buildUserContext, userTimeZone, type UserContext } from "./context";
import { db } from "./db";

export interface DoctorReportData {
  ctx: UserContext;
  generatedOn: string;
  days: { date: string; meals: number; calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; activityMin: number }[];
  mealList: { date: string; slot: string; title: string; calories: number }[];
}

/** Last 7 days of food, exercise, weight and blood markers, for a doctor or dietitian. */
export async function doctorReport(userId: string): Promise<DoctorReportData | null> {
  const ctx = await buildUserContext(userId);
  if (!ctx) return null;
  const tz = userTimeZone(ctx.profile);
  const since = new Date(Date.now() - 8 * 24 * 3600 * 1000);
  const [meals, activities] = await Promise.all([
    db.meal.findMany({ where: { userId, eatenAt: { gte: since } }, orderBy: { eatenAt: "asc" } }),
    db.activity.findMany({ where: { userId, date: { gte: since } } }),
  ]);
  const dates = Array.from({ length: 7 }, (_, i) => localDate(new Date(Date.now() - (6 - i) * 24 * 3600 * 1000), tz));
  const days = dates.map((date) => {
    const ms = meals.filter((m) => localDate(m.eatenAt, tz) === date);
    const sum = (k: "calories" | "proteinG" | "carbsG" | "fatG" | "fiberG") => Math.round(ms.reduce((s, m) => s + m[k], 0));
    return {
      date,
      meals: ms.length,
      calories: sum("calories"),
      proteinG: sum("proteinG"),
      carbsG: sum("carbsG"),
      fatG: sum("fatG"),
      fiberG: sum("fiberG"),
      activityMin: activities.filter((a) => a.date.toISOString().slice(0, 10) === date).reduce((s, a) => s + a.minutes, 0),
    };
  });
  const mealList = meals
    .filter((m) => dates.includes(localDate(m.eatenAt, tz)))
    .map((m) => ({ date: localDate(m.eatenAt, tz), slot: m.slot, title: m.title, calories: Math.round(m.calories) }));
  return { ctx, generatedOn: ctx.todayDate, days, mealList };
}
