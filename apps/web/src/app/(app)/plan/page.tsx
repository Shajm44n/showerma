import { formatMoney, MealPlanSchema, sumNutrients, type PlanIssue } from "@fiteat/core";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { GeneratePlan } from "./GeneratePlan";

export default async function PlanPage() {
  const { userId, ctx } = await requireContext();
  const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const plan = MealPlanSchema.safeParse(latest?.plan);
  const issues = (latest?.issues ?? []) as unknown as PlanIssue[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Your weekly plan</h1>
        <p className="text-sm text-stone-600">
          {ctx.macros.calories} kcal/day · protein {ctx.macros.proteinG} g · {ctx.profile.dietType} ·{" "}
          {[ctx.profile.region, ctx.profile.country].filter(Boolean).join(", ")}
          {ctx.labs?.constraints.length ? " · adapted to your blood report" : ""}
          {ctx.profile.dailyBudget ? ` · budget ${formatMoney(ctx.profile.dailyBudget, ctx.profile.currency)}/day` : ""}
        </p>
      </div>
      <GeneratePlan hasPlan={plan.success} />
      {issues.length > 0 && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">Automatic checks found:</p>
          <ul className="list-disc pl-5">
            {issues.map((i, n) => (
              <li key={n}>
                {i.day}: {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {plan.success && (
        <>
          {plan.data.notes && <p className="text-sm text-stone-600">{plan.data.notes}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {plan.data.days.map((d) => (
              <section key={d.day} className="card">
                <div className="mb-2 flex justify-between">
                  <h2 className="font-semibold">{d.day}</h2>
                  <span className="text-sm text-stone-500">
                    {Math.round(sumNutrients(d.meals).calories)} kcal
                    {d.meals.some((m) => m.estimatedCost !== undefined) &&
                      ` · ~${formatMoney(d.meals.reduce((s, m) => s + (m.estimatedCost ?? 0), 0), ctx.profile.currency)}`}
                  </span>
                </div>
                <ul className="space-y-3 text-sm">
                  {d.meals.map((m, i) => (
                    <li key={i}>
                      <div>
                        <span className="capitalize text-stone-500">{m.slot}:</span> <b>{m.dish}</b>
                      </div>
                      <div className="text-stone-600">
                        {m.portion} · {Math.round(m.calories)} kcal · P {Math.round(m.proteinG)} g · C {Math.round(m.carbsG)} g · F {Math.round(m.fatG)} g
                        {m.estimatedCost !== undefined && ` · ~${formatMoney(m.estimatedCost, ctx.profile.currency)}`}
                      </div>
                      <div className="text-xs text-stone-500">{m.why}</div>
                      <Link
                        className="text-xs text-brand-700 underline"
                        href={`/companion?q=${encodeURIComponent(`Suggest a swap for ${d.day} ${m.slot}: ${m.dish}`)}`}
                      >
                        Swap this
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
