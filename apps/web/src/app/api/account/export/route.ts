import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Downloads everything FitEat holds about the user as JSON (data portability). */
export const GET = route(async () => {
  const userId = await getUserId();
  const [user, meals, weights, labs, plans, chat, activities, occasions, suggestions, cartActions, recipes, pantry, shops, events] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { email: true, createdAt: true, profile: true, consentAt: true, consentVersion: true, analyticsOptOut: true } }),
    db.meal.findMany({ where: { userId }, orderBy: { eatenAt: "asc" } }),
    db.weightEntry.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    db.labReport.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    db.mealPlan.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    db.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    db.activity.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    db.occasion.findMany({ where: { userId } }),
    db.externalSuggestion.findMany({ where: { userId } }),
    db.cartAction.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    db.recipe.findMany({ where: { userId } }),
    db.pantryItem.findMany({ where: { userId } }),
    db.shop.findMany({ where: { userId } }),
    db.event.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { createdAt: true, name: true, path: true, props: true } }),
  ]);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), user, meals, weights, labs, plans, chat, activities, occasions, suggestions, cartActions, recipes, pantry, shops, usageEvents: events }, null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fiteat-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
