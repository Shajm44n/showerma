import { formatMoney, MealPlanSchema, sumNutrients, type PlanIssue } from "@fiteat/core";
import { HomeIcon, UtensilsIcon } from "@/components/Icons";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { db } from "@/lib/db";
import { requireContext, WEEKDAYS } from "@/lib/page";
import { cookHref } from "@/lib/recipes";
import { GeneratePlan } from "./GeneratePlan";

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { userId, ctx } = await requireContext();
  const { day: dayParam } = await searchParams;
  const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const parsed = MealPlanSchema.safeParse(latest?.plan);
  const plan = parsed.success ? parsed.data : null;
  const issues = (latest?.issues ?? []) as unknown as PlanIssue[];
  const money = (n: number) => formatMoney(n, ctx.profile.currency);

  const today = WEEKDAYS[new Date().getDay()]!.toLowerCase();
  const selected =
    plan?.days.find((d) => d.day.toLowerCase() === (dayParam ?? today).toLowerCase()) ?? plan?.days[0] ?? null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Your weekly plan</h1>
        <p className="mt-1 text-sm text-stone-600">
          {ctx.macros.calories} kcal/day · protein {ctx.macros.proteinG} g · <span className="capitalize">{ctx.profile.dietType}</span>
          {ctx.profile.dailyBudget ? ` · budget ${money(ctx.profile.dailyBudget)}/day` : ""}
          {ctx.labs?.constraints.length ? " · adapted to your blood report" : ""}
        </p>
      </div>

      {plan && <AiNotice />}

      {plan && selected && (
        <>
          {/* Day picker: scrolls sideways on phones */}
          <nav aria-label="Day" className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {plan.days.map((d) => {
              const active = d.day === selected.day;
              return (
                <Link
                  key={d.day}
                  href={`/plan?day=${encodeURIComponent(d.day)}`}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={`min-h-11 shrink-0 snap-start rounded-full border px-4 py-2 text-sm ${
                    active ? "border-brand-600 bg-brand-600 font-semibold text-white" : "border-stone-300 bg-white text-stone-700"
                  }`}
                >
                  {d.day.toLowerCase() === today ? "Today" : d.day.slice(0, 3)}
                </Link>
              );
            })}
          </nav>

          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{selected.day}</h2>
              <span className="text-sm text-stone-500">
                {Math.round(sumNutrients(selected.meals).calories)} kcal
                {selected.meals.some((m) => m.estimatedCost !== undefined) &&
                  ` · ~${money(selected.meals.reduce((s, m) => s + (m.estimatedCost ?? 0), 0))} to cook at home`}
              </span>
            </div>

            {selected.meals.map((m, i) => (
              <article key={i} className="card space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-brand-700">{m.slot}</div>
                <h3 className="text-base font-semibold">{m.dish}</h3>
                <p className="text-sm text-stone-600">
                  {m.portion} · {Math.round(m.calories)} kcal · P {Math.round(m.proteinG)} g · C {Math.round(m.carbsG)} g · F{" "}
                  {Math.round(m.fatG)} g
                </p>
                <p className="text-sm">{m.why}</p>

                <dl className="space-y-1.5 rounded-xl bg-stone-50 p-3 text-sm">
                  <div className="flex gap-2">
                    <dt aria-label="Cook at home" className="text-stone-500"><HomeIcon size={18} /></dt>
                    <dd>
                      <b>Cook at home</b>
                      {m.estimatedCost !== undefined && <> · ~{money(m.estimatedCost)}</>}
                      {m.whereToGet && <div className="text-stone-600">Get it: {m.whereToGet}</div>}
                    </dd>
                  </div>
                  {m.eatOutWhere && (
                    <div className="flex gap-2">
                      <dt aria-label="Eat out" className="text-stone-500"><UtensilsIcon size={18} /></dt>
                      <dd>
                        <b>Eat out</b>
                        {m.eatOutPrice != null && <> · ~{money(m.eatOutPrice)}</>}
                        <div className="text-stone-600">{m.eatOutWhere}</div>
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link className="btn" href={cookHref(m)} data-testid="plan-cook">
                    Cook it
                  </Link>
                  <Link
                    className="btn-secondary"
                    href={`/delivery?slot=${m.slot}&craving=${encodeURIComponent(m.dish)}`}
                  >
                    Find on Swiggy
                  </Link>
                  <Link
                    className="btn-secondary"
                    href={`/companion?q=${encodeURIComponent(`Suggest a swap for ${selected.day} ${m.slot}: ${m.dish}, with where to get it and the cost`)}`}
                  >
                    Swap
                  </Link>
                </div>
              </article>
            ))}
          </section>

          {plan.notes && <p className="text-sm text-stone-600">{plan.notes}</p>}
          <p className="text-xs text-stone-500">Prices are rough local estimates and vary by shop and season.</p>
        </>
      )}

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

      {plan && (
        <Link href="/plan/grocery" className="card flex items-center justify-between gap-3" data-testid="grocery-link">
          <span>
            <span className="font-semibold">Weekly grocery list</span>
            <span className="block text-sm text-stone-600">Everything for this plan, with prices and where to buy</span>
          </span>
          <span aria-hidden>›</span>
        </Link>
      )}

      <GeneratePlan hasPlan={Boolean(plan)} />
    </div>
  );
}
