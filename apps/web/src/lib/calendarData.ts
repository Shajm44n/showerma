import { dayIn, shiftMonth, zonedTime, type DayTotals } from "@fiteat/core";
import { db } from "./db";

/** Meals totals per local day (YYYY-MM-DD) between two days (inclusive start, exclusive end). */
export async function dayTotals(userId: string, tz: string, fromDay: string, toDay: string) {
  const meals = await db.meal.findMany({
    where: { userId, eatenAt: { gte: zonedTime(fromDay, 0, 0, tz), lt: zonedTime(toDay, 0, 0, tz) } },
    orderBy: { eatenAt: "asc" },
  });
  const days = new Map<string, DayTotals>();
  for (const m of meals) {
    const k = dayIn(m.eatenAt, tz);
    const d = days.get(k) ?? { meals: 0, calories: 0, cost: 0 };
    d.meals++;
    d.calories += m.calories;
    d.cost += m.cost ?? 0;
    days.set(k, d);
  }
  return { meals, days };
}

export const monthRange = (month: string) => [`${month}-01`, `${shiftMonth(month, 1)}-01`] as const;
