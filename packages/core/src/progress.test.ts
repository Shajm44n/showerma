import { describe, expect, it } from "vitest";
import { computeProgress, localDate, streaks, type DayLog, type ProgressInput } from "./index";

const day = (date: string, over: Partial<DayLog> = {}): DayLog => ({ date, meals: 3, calories: 1500, proteinG: 90, cost: 300, ...over });
const base = (over: Partial<ProgressInput> = {}): ProgressInput => ({
  today: "2026-11-28",
  days: [],
  weights: [],
  targets: { calories: 1500, proteinG: 90, dailyBudget: 400 },
  goal: { type: "lose", targetWeightKg: 70 },
  startWeightKg: 80,
  confirmedLabReports: 0,
  plansCreated: 0,
  ...over,
});

describe("streaks", () => {
  it("counts the current run ending today or yesterday, and the best run", () => {
    expect(streaks(["2026-11-26", "2026-11-27", "2026-11-28"], "2026-11-28")).toEqual({ current: 3, best: 3 });
    expect(streaks(["2026-11-26", "2026-11-27"], "2026-11-28").current).toBe(2); // today not logged yet
    expect(streaks(["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-26"], "2026-11-28")).toEqual({ current: 0, best: 4 });
    expect(streaks(["2026-10-31", "2026-11-01"], "2026-11-01").current).toBe(2); // across months
  });
});

describe("computeProgress", () => {
  it("awards habit badges and points", () => {
    const days = Array.from({ length: 7 }, (_, i) => day(`2026-11-${22 + i}`));
    const r = computeProgress(base({ days, plansCreated: 1, confirmedLabReports: 1, weights: [{ date: "2026-11-22", weightKg: 80 }] }));
    const earned = r.badges.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first_meal", "streak_3", "streak_7", "balanced_week", "protein_pro", "budget_keeper", "planner", "lab_aware", "first_weigh_in"]));
    expect(r.streak).toBe(7);
    expect(r.points).toBeGreaterThan(250);
    expect(r.level.number).toBeGreaterThanOrEqual(2);
  });

  it("never rewards under-eating: days far below target are not on-target", () => {
    const days = Array.from({ length: 7 }, (_, i) => day(`2026-11-${22 + i}`, { calories: 800 }));
    const r = computeProgress(base({ days }));
    expect(r.badges.find((b) => b.id === "balanced_week")?.earned).toBe(false);
  });

  it("awards weight milestones only at a safe pace", () => {
    const safe = computeProgress(
      base({ weights: [{ date: "2026-10-01", weightKg: 80 }, { date: "2026-11-14", weightKg: 76 }, { date: "2026-11-28", weightKg: 75 }] }),
    );
    expect(safe.goalProgress).toBeCloseTo(0.5);
    expect(safe.badges.find((b) => b.id === "goal_50")?.earned).toBe(true);
    expect(safe.paceWarning).toBeNull();

    const fast = computeProgress(base({ weights: [{ date: "2026-11-14", weightKg: 80 }, { date: "2026-11-28", weightKg: 75 }] }));
    expect(fast.goalProgress).toBeCloseTo(0.5);
    expect(fast.badges.find((b) => b.id === "goal_25")?.earned).toBe(false);
    expect(fast.paceWarning).toMatch(/faster than the safe pace/);
  });

  it("supports gain goals and maintain goals", () => {
    const gain = computeProgress(base({ goal: { type: "gain", targetWeightKg: 60 }, startWeightKg: 50, weights: [{ date: "2026-09-01", weightKg: 50 }, { date: "2026-11-28", weightKg: 55 }] }));
    expect(gain.badges.find((b) => b.id === "goal_50")?.earned).toBe(true);
    const maintain = computeProgress(base({ goal: { type: "maintain" } }));
    expect(maintain.goalProgress).toBeNull();
    expect(maintain.badges.some((b) => b.id.startsWith("goal_"))).toBe(false);
  });

  it("hides the budget badge when no budget is set, and suggests the next badge", () => {
    const r = computeProgress(base({ targets: { calories: 1500, proteinG: 90, dailyBudget: null }, days: [day("2026-11-28")] }));
    expect(r.badges.some((b) => b.id === "budget_keeper")).toBe(false);
    expect(r.nextBadge?.earned).toBe(false);
  });
});

describe("localDate", () => {
  it("uses the user's time zone", () => {
    const t = new Date("2026-11-27T20:00:00Z"); // 01:30 on the 28th in India
    expect(localDate(t, "Asia/Kolkata")).toBe("2026-11-28");
    expect(localDate(t, "UTC")).toBe("2026-11-27");
    expect(localDate(t, "Not/AZone")).toBe("2026-11-27");
  });
});
