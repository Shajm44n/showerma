import { redirect } from "next/navigation";
import { currentUserId } from "./auth";
import { buildUserContext } from "./context";
import { db } from "./db";

/** For server pages: returns the user's context or sends them to onboarding. */
export async function requireUserId(): Promise<string> {
  const id = await currentUserId();
  if (!id) redirect("/login");
  return id;
}

export async function requireContext() {
  const userId = await requireUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) redirect("/onboarding");
  return { userId, ctx };
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function recentMeals(userId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  return db.meal.findMany({ where: { userId, eatenAt: { gte: since } }, orderBy: { eatenAt: "desc" } });
}
