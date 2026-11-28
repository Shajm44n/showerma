import { buildUserContext, type UserContext } from "./context";
import { loadProgress } from "./progress";

export interface CareSummary {
  name: string;
  calories: { eaten: number; target: number };
  meals: number;
  streak: number;
  points: number;
  weight: { now: number; start: number | null; target: number | null };
  labFlags: number;
  ctx: UserContext;
}

/** A short, read-only snapshot of someone's day, for family carers and group views. */
export async function careSummary(userId: string): Promise<CareSummary | null> {
  const ctx = await buildUserContext(userId);
  if (!ctx) return null;
  const progress = await loadProgress(userId, ctx);
  const cal = ctx.today.progress.find((x) => x.key === "calories");
  return {
    name: ctx.profile.name,
    calories: { eaten: cal?.eaten ?? 0, target: ctx.macros.calories },
    meals: ctx.today.meals.length,
    streak: progress.streak,
    points: progress.points,
    weight: { now: ctx.profile.weightKg, start: ctx.weights[0]?.weightKg ?? null, target: ctx.profile.goal.targetWeightKg ?? null },
    labFlags: ctx.labs?.flags.filter((f) => f.status !== "normal").length ?? 0,
    ctx,
  };
}
