import { formatMoney } from "@fiteat/core";
import Link from "next/link";
import { LabFlags } from "@/components/LabFlags";
import { ProgressBar } from "@/components/ProgressBar";
import { requireContext, WEEKDAYS } from "@/lib/page";

const UNITS: Record<string, [string, string]> = {
  calories: ["Calories", "kcal"],
  proteinG: ["Protein", "g"],
  carbsG: ["Carbs", "g"],
  fatG: ["Fat", "g"],
  fiberG: ["Fibre", "g"],
};

export default async function DashboardPage() {
  const { ctx } = await requireContext();
  const p = ctx.profile;
  const todayName = WEEKDAYS[new Date().getDay()];
  const todayPlan = ctx.plan?.days.find((d) => d.day.toLowerCase() === todayName?.toLowerCase()) ?? ctx.plan?.days[0];
  const cal = ctx.today.progress.find((x) => x.key === "calories");
  const remaining = Math.max(0, (cal?.target ?? 0) - (cal?.eaten ?? 0));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hi {p.name} 👋</h1>
        <p className="text-sm text-stone-600">
          {remaining > 0 ? `${remaining} kcal left for today.` : "You've reached today's target."}{" "}
          <Link href="/companion" className="text-brand-700 underline">
            Ask your companion
          </Link>{" "}
          what to eat next.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="BMI" value={String(ctx.bmi)} sub={ctx.bmiCategory[0]!.toUpperCase() + ctx.bmiCategory.slice(1)} />
        <Stat label="Daily target" value={`${ctx.macros.calories} kcal`} sub={`TDEE ${ctx.target.tdee} kcal`} />
        <Stat
          label="Goal"
          value={p.goal.type === "maintain" ? "Maintain weight" : `${p.goal.type === "lose" ? "Lose" : "Gain"} to ${p.goal.targetWeightKg ?? "?"} kg`}
          sub={`${ctx.target.weeklyChangeKg > 0 ? "+" : ""}${ctx.target.weeklyChangeKg} kg/week${ctx.target.weeksToGoal ? ` · ~${ctx.target.weeksToGoal} weeks` : ""}`}
        />
      </div>
      {ctx.target.notes.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{ctx.target.notes.join(" ")}</p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Today</h2>
          {ctx.today.progress.map((x) => (
            <ProgressBar key={x.key} label={UNITS[x.key]![0]} unit={UNITS[x.key]![1]} eaten={x.eaten} target={x.target} />
          ))}
          <div className="pt-2">
            {ctx.today.meals.length ? (
              <ul className="space-y-1 text-sm">
                {ctx.today.meals.map((m, i) => (
                  <li key={i} className="flex justify-between">
                    <span>
                      <span className="capitalize text-stone-500">{m.slot}:</span> {m.title}
                    </span>
                    <span className="text-stone-500">{m.calories} kcal</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">No meals logged yet.</p>
            )}
            {ctx.budget.daily !== null && (
              <p className="mt-3 text-sm text-stone-600">
                Budget: {formatMoney(ctx.budget.remaining ?? 0, ctx.budget.currency)} left of{" "}
                {formatMoney(ctx.budget.daily, ctx.budget.currency)}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/meals" className="btn">
                Log a meal photo
              </Link>
              <Link href="/delivery" className="btn-secondary">
                Delivery picks
              </Link>
            </div>
          </div>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Today&apos;s plan{todayPlan ? ` (${todayPlan.day})` : ""}</h2>
          {todayPlan ? (
            <ul className="space-y-2 text-sm">
              {todayPlan.meals.map((m, i) => (
                <li key={i}>
                  <span className="capitalize text-stone-500">{m.slot}:</span> {m.dish}{" "}
                  <span className="text-stone-500">({m.portion}, {Math.round(m.calories)} kcal)</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">No plan yet.</p>
          )}
          <Link href="/plan" className="btn-secondary">
            {todayPlan ? "See the week" : "Create my plan"}
          </Link>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Blood report</h2>
          {ctx.labs ? (
            <>
              <LabFlags flags={ctx.labs.flags} />
              {ctx.labs.needsDoctor && (
                <p className="text-sm text-red-700">Some values need a doctor&apos;s review. Please share this report with your doctor.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-stone-500">Upload a recent blood report so your plan can adapt to it.</p>
          )}
          <Link href="/health" className="btn-secondary">
            {ctx.labs ? "Health details" : "Upload report"}
          </Link>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Weight</h2>
          {ctx.weights.length ? (
            <ul className="space-y-1 text-sm">
              {ctx.weights.slice(-5).reverse().map((w) => (
                <li key={w.date + w.weightKg} className="flex justify-between">
                  <span className="text-stone-500">{w.date}</span>
                  <span>{w.weightKg} kg</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">No weigh-ins yet.</p>
          )}
          <Link href="/health" className="btn-secondary">
            Log weight
          </Link>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card">
      <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
      <div className="text-sm text-stone-600">{sub}</div>
    </div>
  );
}
