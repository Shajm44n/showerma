import type { MealSlot } from "./schemas";

/**
 * Logging by date. A meal belongs to a calendar day in the user's own time zone; logging last
 * night's dinner at 12:30 am must land on yesterday, not "tonight".
 */

/** Typical clock time for each meal, used when logging for a past day. */
export const SLOT_TIME: Record<MealSlot, [number, number]> = {
  breakfast: [8, 30],
  lunch: [13, 0],
  snack: [17, 0],
  dinner: [20, 30],
  mid_morning: [11, 0],
  late_night: [23, 0],
};

/** Until this hour, a dinner or snack being logged is assumed to be from the night before. */
export const LATE_NIGHT_UNTIL = 4;

const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD of `d` in `timeZone`. */
export function dayIn(d: Date, timeZone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function hourIn(d: Date, timeZone: string): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hour12: false }).format(d)) % 24;
}

/** Adds days to a YYYY-MM-DD date. */
export function addDaysTo(day: string, n: number): string {
  const t = Date.parse(`${day}T00:00:00Z`) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The UTC instant of a wall-clock time on `day` in `timeZone` (DST-safe to the minute). */
export function zonedTime(day: string, hour: number, minute: number, timeZone: string): Date {
  const guess = Date.parse(`${day}T${pad(hour)}:${pad(minute)}:00Z`);
  const offset = (t: number) => {
    const p = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find((x) => x.type === k)!.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - t;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}

/** Which day a new log should default to: yesterday for dinner/snack logged after midnight. */
export function defaultLogDay(slot: MealSlot, now: Date, timeZone: string): string {
  const today = dayIn(now, timeZone);
  return hourIn(now, timeZone) < LATE_NIGHT_UNTIL && (slot === "dinner" || slot === "snack" || slot === "late_night") ? addDaysTo(today, -1) : today;
}

/**
 * When the meal was eaten: now for today's meals (unless that would be earlier than it's
 * plausible), else the usual time for that meal on the chosen day.
 */
export function eatenAtFor(day: string, slot: MealSlot, now: Date, timeZone: string): Date {
  if (day === dayIn(now, timeZone)) return now;
  const [h, m] = SLOT_TIME[slot];
  return zonedTime(day, h, m, timeZone);
}
