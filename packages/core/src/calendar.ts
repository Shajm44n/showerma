/**
 * Calendar view: how each day went against the calorie target (and budget).
 * "On target" is within ±10%; eating well under target is shown as "light", not as success.
 */

export type DayStatus = "on" | "over" | "light" | "partial" | "none";

export interface DayTotals {
  meals: number;
  calories: number;
  cost: number;
}

export function dayStatus(d: DayTotals, targetCalories: number): DayStatus {
  if (d.meals === 0) return "none";
  const ratio = targetCalories > 0 ? d.calories / targetCalories : 0;
  // A single small log usually means the day wasn't fully logged.
  if (d.meals === 1 && ratio < 0.6) return "partial";
  if (ratio > 1.1) return "over";
  if (ratio < 0.9) return "light";
  return "on";
}

export const DAY_STATUS_LABEL: Record<DayStatus, string> = {
  on: "On target",
  over: "Over",
  light: "Under target",
  partial: "Partly logged",
  none: "Not logged",
};

/** Weeks (Monday first) for a month "YYYY-MM"; null for padding cells. */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export interface MonthSummary {
  logged: number;
  onTarget: number;
  over: number;
  light: number;
  avgCalories: number | null;
  /** Days with spending recorded that stayed within the daily budget. */
  withinBudget: number;
  budgetDays: number;
}

export function summarizeMonth(days: Map<string, DayTotals>, targetCalories: number, dailyBudget: number | null): MonthSummary {
  let logged = 0;
  let onTarget = 0;
  let over = 0;
  let light = 0;
  let kcal = 0;
  let withinBudget = 0;
  let budgetDays = 0;
  for (const d of days.values()) {
    const s = dayStatus(d, targetCalories);
    if (s === "none") continue;
    logged++;
    kcal += d.calories;
    if (s === "on") onTarget++;
    if (s === "over") over++;
    if (s === "light") light++;
    if (dailyBudget !== null && d.cost > 0) {
      budgetDays++;
      if (d.cost <= dailyBudget) withinBudget++;
    }
  }
  return { logged, onTarget, over, light, avgCalories: logged ? Math.round(kcal / logged) : null, withinBudget, budgetDays };
}
