import { formatMoney, type MealSlot } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { BagIcon, CameraIcon, ChatIcon } from "@/components/Icons";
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

const ORDER: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

export default async function DashboardPage() {
  const { ctx } = await requireContext();
  const p = ctx.profile;
  const money = (n: number) => formatMoney(n, p.currency);
  const todayName = WEEKDAYS[new Date().getDay()]!;
  const todayPlan = ctx.plan?.days.find((d) => d.day.toLowerCase() === todayName.toLowerCase()) ?? ctx.plan?.days[0];
  const cal = ctx.today.progress.find((x) => x.key === "calories");
  const remainingKcal = Math.max(0, (cal?.target ?? 0) - (cal?.eaten ?? 0));

  // Next planned meal = first slot not logged yet today.
  const loggedSlots = new Set(ctx.today.meals.map((m) => m.slot));
  const nextSlot = ORDER.find((s) => !loggedSlots.has(s));
  const nextMeal = nextSlot ? todayPlan?.meals.find((m) => m.slot === nextSlot) : undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Hi {p.name} 👋</h1>
        <p className="text-sm text-stone-600">{todayName}</p>
      </div>

      {/* Key numbers */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Stat label="Calories left" value={`${remainingKcal}`} sub={`of ${ctx.macros.calories} kcal`} />
        <Stat
          label="Budget left"
          value={ctx.budget.remaining === null ? "—" : money(ctx.budget.remaining)}
          sub={ctx.budget.daily === null ? "Not set" : `of ${money(ctx.budget.daily)}`}
          href={ctx.budget.daily === null ? "/onboarding" : undefined}
        />
        <Stat label="BMI" value={String(ctx.bmi)} sub={ctx.bmiCategory[0]!.toUpperCase() + ctx.bmiCategory.slice(1)} />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-2">
        <Action href="/meals" icon={<CameraIcon />} label="Log meal" primary />
        <Action href="/delivery" icon={<BagIcon />} label="Order food" />
        <Action href="/companion" icon={<ChatIcon />} label="Ask coach" />
      </div>

      {/* Next meal */}
      <section className="card space-y-2">
        <h2 className="font-semibold">{nextSlot ? `Next: ${nextSlot}` : "All meals logged today 🎉"}</h2>
        {nextMeal ? (
          <>
            <p className="text-base font-medium">{nextMeal.dish}</p>
            <p className="text-sm text-stone-600">
              {nextMeal.portion} · {Math.round(nextMeal.calories)} kcal
            </p>
            <ul className="space-y-1 text-sm">
              <li>
                🏠 Cook at home{nextMeal.estimatedCost !== undefined && <> · ~{money(nextMeal.estimatedCost)}</>}
                {nextMeal.whereToGet && <span className="text-stone-600"> · {nextMeal.whereToGet}</span>}
              </li>
              {nextMeal.eatOutWhere && (
                <li>
                  🍽️ Eat out{nextMeal.eatOutPrice != null && <> · ~{money(nextMeal.eatOutPrice)}</>}
                  <span className="text-stone-600"> · {nextMeal.eatOutWhere}</span>
                </li>
              )}
            </ul>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href={`/delivery?slot=${nextMeal.slot}&craving=${encodeURIComponent(nextMeal.dish)}`} className="btn-secondary">
                Find on Swiggy
              </Link>
              <Link href="/plan" className="btn-secondary">
                Full plan
              </Link>
            </div>
            <AiNotice compact />
          </>
        ) : nextSlot ? (
          <div className="space-y-2">
            <p className="text-sm text-stone-600">No plan yet. Create one to get daily meal ideas with prices.</p>
            <Link href="/plan" className="btn">
              Create my plan
            </Link>
          </div>
        ) : null}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Today so far</h2>
          {ctx.today.progress.map((x) => (
            <ProgressBar key={x.key} label={UNITS[x.key]![0]} unit={UNITS[x.key]![1]} eaten={x.eaten} target={x.target} />
          ))}
          {ctx.today.meals.length ? (
            <ul className="space-y-1 pt-2 text-sm">
              {ctx.today.meals.map((m, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    <span className="capitalize text-stone-500">{m.slot}:</span> {m.title}
                  </span>
                  <span className="shrink-0 text-stone-500">{m.calories} kcal</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">No meals logged yet.</p>
          )}
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Goal</h2>
          <p className="text-sm">
            {p.goal.type === "maintain"
              ? "Maintain your weight"
              : `${p.goal.type === "lose" ? "Lose" : "Gain"} to ${p.goal.targetWeightKg ?? "?"} kg`}{" "}
            <span className="text-stone-500">
              · {ctx.target.weeklyChangeKg > 0 ? "+" : ""}
              {ctx.target.weeklyChangeKg} kg/week{ctx.target.weeksToGoal ? ` · about ${ctx.target.weeksToGoal} weeks` : ""}
            </span>
          </p>
          {ctx.target.notes.length > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{ctx.target.notes.join(" ")}</p>}
          {ctx.weights.length > 0 && (
            <p className="text-sm text-stone-600">
              Latest weight: {ctx.weights.at(-1)!.weightKg} kg ({ctx.weights.at(-1)!.date})
            </p>
          )}
          <Link href="/health" className="btn-secondary">
            Log weight
          </Link>
        </section>

        <section className="card space-y-3 md:col-span-2">
          <h2 className="font-semibold">Blood report</h2>
          {ctx.labs ? (
            <>
              <LabFlags flags={ctx.labs.flags} />
              {ctx.labs.needsDoctor && (
                <p className="text-sm font-medium text-red-700">Some values need a doctor&apos;s review. Please share this report with your doctor.</p>
              )}
              <AiNotice compact />
            </>
          ) : (
            <p className="text-sm text-stone-500">Upload a recent blood report so your plan can adapt to it.</p>
          )}
          <Link href="/health" className="btn-secondary">
            {ctx.labs ? "Health details" : "Upload report"}
          </Link>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, href }: { label: string; value: string; sub: string; href?: string }) {
  const body = (
    <>
      <div className="text-[11px] uppercase tracking-wide text-stone-500 sm:text-xs">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold sm:text-xl">{value}</div>
      <div className={`truncate text-xs sm:text-sm ${href ? "text-brand-700 underline" : "text-stone-600"}`}>{sub}</div>
    </>
  );
  return href ? (
    <Link href={href} className="card block !p-3 sm:!p-5">
      {body}
    </Link>
  ) : (
    <div className="card !p-3 sm:!p-5">{body}</div>
  );
}

function Action({ href, icon, label, primary }: { href: string; icon: React.ReactNode; label: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border text-sm font-medium transition active:scale-[0.98] ${
        primary ? "border-brand-600 bg-brand-600 text-white" : "border-stone-200 bg-white text-stone-800"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}
