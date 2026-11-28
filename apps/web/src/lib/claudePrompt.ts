import { CONSTRAINT_GUIDANCE, formatMoney, type MealSlot } from "@fiteat/core";
import type { UserContext } from "./context";

/**
 * A ready-to-send request for Claude. It carries the user's numbers, so it works even if the
 * FitEat connector isn't added; with the connector, Claude also saves the picks back to FitEat.
 */
export function deliveryPrompt(ctx: UserContext, slot: MealSlot, app: "Zomato" | "Swiggy" = "Zomato", craving?: string): string {
  const cal = ctx.today.progress.find((p) => p.key === "calories");
  const kcalLeft = Math.max(0, Math.round((cal?.target ?? 0) - (cal?.eaten ?? 0)));
  const p = ctx.profile;
  const budget = ctx.budget.remaining === null ? "" : ` and ${formatMoney(ctx.budget.remaining, ctx.budget.currency)}`;
  const lines = [
    `Find me a healthy ${slot} on ${app}${craving ? ` (I'm in the mood for ${craving})` : ""} near ${[p.region, p.country].filter(Boolean).join(", ")}.`,
    `I have about ${kcalLeft} kcal${budget} left today. Diet: ${p.dietType}.${p.allergies.length ? ` Allergic to: ${p.allergies.join(", ")}.` : ""}`,
  ];
  if (ctx.labs?.constraints.length) {
    lines.push(`From my blood report: ${ctx.labs.constraints.slice(0, 4).map((c) => CONSTRAINT_GUIDANCE[c]).join(" ")}`);
  }
  lines.push(
    `Show 3 options with restaurant, area, dishes, real prices from ${app}, and estimated calories/protein. Prefer grilled, steamed or whole-grain dishes. Don't place an order.`,
    `If the FitEat connector is available, check my status there first and send your best picks to FitEat.`,
  );
  return lines.join("\n");
}
