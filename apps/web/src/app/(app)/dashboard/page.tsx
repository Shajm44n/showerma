import { formatMoney, type MealSlot } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { BadgeCelebration } from "@/components/BadgeCelebration";
import { CalorieRing } from "@/components/CalorieRing";
import { BagIcon, ChatIcon } from "@/components/Icons";
import { LabFlags } from "@/components/LabFlags";
import { WeightChart } from "@/components/WeightChart";
import { requireContext, WEEKDAYS } from "@/lib/page";
import { loadProgress } from "@/lib/progress";

const SLOTS: { slot: MealSlot; label: string; emoji: string }[] = [
  { slot: "breakfast", label: "Breakfast", emoji: "🌅" },
  { slot: "lunch", label: "Lunch", emoji: "🍛" },
  { slot: "snack", label: "Snack", emoji: "🍎" },
  { slot: "dinner", label: "Dinner", emoji: "🌙" },
];

export default async function DashboardPage() {
  const { userId, ctx } = await requireContext();
  const progress = await loadProgress(userId, ctx);
  const p = ctx.profile;
  const money = (n: number) => formatMoney(n, p.currency);
  const todayName = WEEKDAYS[new Date().getDay()]!;
  const todayPlan = ctx.plan?.days.find((d) => d.day.toLowerCase() === todayName.toLowerCase()) ?? ctx.plan?.days[0];
  const cal = ctx.today.progress.find((x) => x.key === "calories")!;
  const macro = (key: string) => ctx.today.progress.find((x) => x.key === key)!;
  const newBadges = progress.badges.filter((b) => progress.newBadges.includes(b.id));

  return (
    <div className="space-y-5">
      <BadgeCelebration badges={newBadges} />

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hi {p.name} 👋</h1>
          <p className="text-sm text-stone-600">{todayName}</p>
        </div>
        <Link href="/progress" className="flex shrink-0 items-center gap-2" aria-label="Your progress">
          <span className="chip bg-orange-100 px-3 py-1.5 text-sm text-orange-800">🔥 {progress.streak}</span>
          <span className="chip bg-brand-100 px-3 py-1.5 text-sm text-brand-700">Lv {progress.level.number}</span>
        </Link>
      </div>

      {/* Calories ring + macros */}
      <section className="card">
        <div className="flex items-center gap-4">
          <CalorieRing eaten={cal.eaten} target={cal.target} />
          <dl className="grid flex-1 gap-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone-500">Eaten</dt>
              <dd className="font-semibold">{cal.eaten} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-500">Target</dt>
              <dd className="font-semibold">{cal.target} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-500">Budget left</dt>
              <dd className="font-semibold">
                {ctx.budget.remaining === null ? (
                  <Link href="/onboarding" className="text-brand-700 underline">
                    Set
                  </Link>
                ) : (
                  money(ctx.budget.remaining)
                )}
              </dd>
            </div>
          </dl>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {(
            [
              ["proteinG", "Protein", "bg-sky-500"],
              ["carbsG", "Carbs", "bg-amber-500"],
              ["fatG", "Fat", "bg-rose-500"],
            ] as const
          ).map(([key, label, color]) => {
            const m = macro(key);
            return (
              <div key={key}>
                <div className="text-xs text-stone-500">{label}</div>
                <div className="mt-1 h-1.5 rounded-full bg-stone-100">
                  <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${Math.min(100, m.ratio * 100)}%` }} />
                </div>
                <div className="mt-1 text-xs font-medium">
                  {m.eaten}/{m.target} g
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {progress.paceWarning && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ {progress.paceWarning}</p>}

      {/* Meals by slot */}
      <section className="card !p-0">
        <h2 className="px-4 pt-4 font-semibold sm:px-5">Today&apos;s meals</h2>
        <ul className="divide-y divide-stone-100">
          {SLOTS.map(({ slot, label, emoji }) => {
            const logged = ctx.today.meals.filter((m) => m.slot === slot);
            const planned = todayPlan?.meals.find((m) => m.slot === slot);
            const kcal = logged.reduce((s, m) => s + m.calories, 0);
            return (
              <li key={slot} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xl" aria-hidden>
                  {emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{label}</span>
                    {logged.length > 0 && <span className="text-sm text-stone-600">{kcal} kcal</span>}
                  </div>
                  {logged.length > 0 ? (
                    <div className="truncate text-sm text-stone-500">{logged.map((m) => m.title).join(", ")}</div>
                  ) : planned ? (
                    <div className="truncate text-sm text-stone-500">
                      Suggested: {planned.dish} · {Math.round(planned.calories)} kcal
                      {planned.estimatedCost !== undefined ? ` · ~${money(planned.estimatedCost)}` : ""}
                    </div>
                  ) : (
                    <div className="text-sm text-stone-400">Not logged yet</div>
                  )}
                </div>
                <Link
                  href={`/meals?slot=${slot}`}
                  aria-label={`Add ${label}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-600 text-2xl leading-none text-brand-700"
                >
                  +
                </Link>
              </li>
            );
          })}
        </ul>
        {todayPlan && (
          <div className="px-4 pb-4 sm:px-5">
            <AiNotice compact />
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/delivery" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white font-medium">
          <BagIcon /> Order food
        </Link>
        <Link href="/companion" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white font-medium">
          <ChatIcon /> Ask coach
        </Link>
      </div>

      {progress.nextBadge && (
        <Link href="/progress" className="card flex items-center gap-3">
          <span className="text-3xl grayscale" aria-hidden>
            {progress.nextBadge.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wide text-stone-500">Next badge</div>
            <div className="font-semibold">{progress.nextBadge.title}</div>
            <div className="mt-1 h-1.5 rounded-full bg-stone-100">
              <div
                className="h-1.5 rounded-full bg-brand-500"
                style={{ width: `${(progress.nextBadge.progress.current / progress.nextBadge.progress.target) * 100}%` }}
              />
            </div>
            <div className="mt-0.5 text-xs text-stone-500">{progress.nextBadge.description}</div>
          </div>
        </Link>
      )}

      <section className="card space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Weight</h2>
          <span className="text-sm text-stone-500">
            BMI {ctx.bmi} · {ctx.bmiCategory}
          </span>
        </div>
        <WeightChart points={ctx.weights} target={p.goal.targetWeightKg} />
        <Link href="/health" className="btn-secondary">
          Log weight
        </Link>
      </section>

      <section className="card space-y-3">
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
  );
}
