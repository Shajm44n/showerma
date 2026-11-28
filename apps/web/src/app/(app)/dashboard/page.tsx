import { allowanceFor, formatMoney, type MealSlot } from "@fiteat/core";
import { DismissCheers } from "@/app/(app)/family/FamilyForms";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { BadgeCelebration } from "@/components/BadgeCelebration";
import { CalorieRing } from "@/components/CalorieRing";
import { Glp1Card, OccasionCard, RetestCard } from "@/components/HealthCards";
import { BagIcon, ChatIcon, MicIcon } from "@/components/Icons";
import { LabFlags } from "@/components/LabFlags";
import { WeightChart } from "@/components/WeightChart";
import { db } from "@/lib/db";
import { t } from "@/lib/i18n";
import { requireContext, WEEKDAYS } from "@/lib/page";
import { loadProgress } from "@/lib/progress";

const SLOTS: { slot: MealSlot; emoji: string }[] = [
  { slot: "breakfast", emoji: "🌅" },
  { slot: "lunch", emoji: "🍛" },
  { slot: "snack", emoji: "🍎" },
  { slot: "dinner", emoji: "🌙" },
];

export default async function DashboardPage() {
  const { userId, ctx } = await requireContext();
  const p = ctx.profile;
  const L = (k: Parameters<typeof t>[1]) => t(p.language, k);
  const todayMidnight = new Date(`${ctx.todayDate}T00:00:00Z`);
  const [progress, cheers, occasion] = await Promise.all([
    loadProgress(userId, ctx),
    db.cheer.findMany({ where: { toUserId: userId, readAt: null }, orderBy: { createdAt: "desc" }, take: 3 }),
    // The nearest feast from 7 days ago (for "back on track") to 7 days ahead.
    db.occasion.findFirst({
      where: { userId, date: { gte: new Date(todayMidnight.getTime() - 2 * 86_400_000), lte: new Date(todayMidnight.getTime() + 7 * 86_400_000) } },
      orderBy: { date: "asc" },
    }),
  ]);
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
          <h1 className="text-2xl font-bold">
            {L("today.hi")} {p.name} 👋
          </h1>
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
              <dt className="text-stone-500">{L("today.eaten")}</dt>
              <dd className="font-semibold">{cal.eaten} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-500">{L("today.target")}</dt>
              <dd className="font-semibold">{cal.target} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-500">{L("today.budgetLeft")}</dt>
              <dd className="font-semibold">
                {ctx.budget.remaining === null ? (
                  <Link href="/onboarding" className="text-brand-700 underline">
                    {L("today.set")}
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

      {cheers.length > 0 && (
        <section className="card space-y-2 border-brand-200 bg-brand-50" data-testid="cheers">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">💌 {L("today.cheers")}</h2>
            <DismissCheers />
          </div>
          <ul className="space-y-1 text-sm">
            {cheers.map((c) => (
              <li key={c.id}>
                <b>{c.fromName}:</b> {c.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      {occasion && <OccasionCard ctx={ctx} occasion={{ kind: occasion.kind, date: occasion.date.toISOString().slice(0, 10) }} />}
      <RetestCard ctx={ctx} />

      {/* Meals by slot */}
      <section className="card !p-0">
        <h2 className="px-4 pt-4 font-semibold sm:px-5">{L("today.meals")}</h2>
        <ul className="divide-y divide-stone-100">
          {SLOTS.map(({ slot, emoji }) => {
            const label = L(`slot.${slot}`);
            const logged = ctx.today.meals.filter((m) => m.slot === slot);
            const planned = todayPlan?.meals.find((m) => m.slot === slot);
            const kcal = logged.reduce((s, m) => s + m.calories, 0);
            const share = allowanceFor(ctx.allowances, slot);
            return (
              <li key={slot} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xl" aria-hidden>
                  {emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{label}</span>
                    {logged.length > 0 ? (
                      <span className={`text-sm ${share.status === "over" ? "font-medium text-amber-700" : "text-stone-600"}`}>
                        {kcal} / {share.plannedCalories} kcal
                      </span>
                    ) : (
                      <span className="text-xs text-stone-500" data-testid={`allowance-${slot}`}>
                        ≤ {share.calories} kcal{share.budget !== null ? ` · ${money(share.budget)}` : ""}
                      </span>
                    )}
                  </div>
                  {logged.length > 0 ? (
                    <div className="truncate text-sm text-stone-500">{logged.map((m) => m.title).join(", ")}</div>
                  ) : planned ? (
                    <div className="truncate text-sm text-stone-500">
                      {L("today.suggested")}: {planned.dish} · {Math.round(planned.calories)} kcal
                      {planned.estimatedCost !== undefined ? ` · ~${money(planned.estimatedCost)}` : ""}
                    </div>
                  ) : (
                    <div className="text-sm text-stone-400">{L("today.notLogged")}</div>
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

      <Link
        href="/meals?voice=1"
        className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand-600 font-semibold text-white shadow-sm"
        data-testid="today-voice"
      >
        <MicIcon /> {p.language === "ml" ? "എന്ത് കഴിച്ചു? പറയൂ" : "Say what you ate"}
      </Link>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/delivery" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white font-medium">
          <BagIcon /> {L("today.orderFood")}
        </Link>
        <Link href="/companion" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white font-medium">
          <ChatIcon /> {L("today.askCoach")}
        </Link>
      </div>

      <Link href="/health#activity" className="card flex items-center justify-between gap-3" data-testid="exercise-card">
        <span>
          <span className="font-semibold">🏃 {L("today.exercise")}</span>
          <span className="block text-sm text-stone-600">
            {ctx.activity.minutes > 0
              ? `${ctx.activity.minutes} min · +${ctx.activity.bonus} kcal ${L("today.exerciseBonus")}`
              : L("today.addExercise")}
          </span>
        </span>
        <span aria-hidden>›</span>
      </Link>

      {p.onGlp1 && <Glp1Card />}

      {progress.nextBadge && (
        <Link href="/progress" className="card flex items-center gap-3">
          <span className="text-3xl grayscale" aria-hidden>
            {progress.nextBadge.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wide text-stone-500">{L("today.nextBadge")}</div>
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
          <h2 className="font-semibold">{L("today.weight")}</h2>
          <span className="text-sm text-stone-500">
            BMI {ctx.bmi} · {ctx.bmiCategory}
          </span>
        </div>
        <WeightChart points={ctx.weights} target={p.goal.targetWeightKg} />
        <Link href="/health" className="btn-secondary">
          {L("today.logWeight")}
        </Link>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">{L("today.bloodReport")}</h2>
        {ctx.labs ? (
          <>
            <LabFlags flags={ctx.labs.flags} />
            {ctx.labs.needsDoctor && (
              <p className="text-sm font-medium text-red-700">{L("today.doctorReview")}</p>
            )}
            <AiNotice compact />
          </>
        ) : (
          <p className="text-sm text-stone-500">{L("today.uploadHint")}</p>
        )}
        <Link href="/health" className="btn-secondary">
          {ctx.labs ? L("today.healthDetails") : L("today.uploadReport")}
        </Link>
      </section>
    </div>
  );
}
