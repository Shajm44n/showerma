import { allowanceFor, formatMoney, OCCASIONS, type MealSlot } from "@fiteat/core";
import { DismissCheers } from "@/app/(app)/family/FamilyForms";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { BadgeCelebration } from "@/components/BadgeCelebration";
import { CalorieRing } from "@/components/CalorieRing";
import { Glp1Card, OccasionCard, RetestCard } from "@/components/HealthCards";
import { LabFlags } from "@/components/LabFlags";
import { WeightChart } from "@/components/WeightChart";
import { db } from "@/lib/db";
import { t } from "@/lib/i18n";
import { requireContext, WEEKDAYS } from "@/lib/page";
import { loadProgress } from "@/lib/progress";

const SLOTS: { slot: MealSlot; emoji: string; bg: string }[] = [
  { slot: "breakfast", emoji: "🌅", bg: "bg-amber-100" },
  { slot: "lunch", emoji: "🍛", bg: "bg-orange-100" },
  { slot: "snack", emoji: "🍪", bg: "bg-pink-100" },
  { slot: "dinner", emoji: "🌙", bg: "bg-indigo-100" },
];

function QuickTile({ href, emoji, label, tone, testId }: { href: string; emoji: string; label: string; tone: string; testId?: string }) {
  return (
    <Link href={href} data-testid={testId} className="flex flex-col items-center gap-1.5 rounded-3xl bg-white p-2.5 text-center shadow-sm ring-1 ring-stone-200/70 transition active:scale-95">
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} text-2xl shadow-md`} aria-hidden>
        {emoji}
      </span>
      <span className="text-xs font-semibold leading-tight text-stone-700">{label}</span>
    </Link>
  );
}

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
      where: { userId, kind: { in: Object.keys(OCCASIONS) }, date: { gte: new Date(todayMidnight.getTime() - 2 * 86_400_000), lte: new Date(todayMidnight.getTime() + 7 * 86_400_000) } },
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

      {/* Hero: greeting, streak, calories ring and macros on a gradient */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 via-emerald-500 to-teal-400 p-5 text-white shadow-[0_18px_40px_-18px_rgba(3,152,85,0.7)]">
        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-cyan-300/30 blur-2xl" aria-hidden />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-white/80">{todayName}</p>
            <h1 className="text-2xl font-extrabold">
              {L("today.hi")} {p.name} 👋
            </h1>
          </div>
          <Link href="/progress" className="flex shrink-0 items-center gap-1.5" aria-label="Your progress">
            <span className="chip bg-white/20 px-3 py-1.5 text-sm text-white backdrop-blur">🔥 {progress.streak}</span>
            <span className="chip bg-white/20 px-3 py-1.5 text-sm text-white backdrop-blur">⭐ Lv {progress.level.number}</span>
          </Link>
        </div>

        <div className="relative mt-4 flex items-center gap-4">
          <CalorieRing eaten={cal.eaten} target={cal.target} onDark />
          <dl className="grid flex-1 gap-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-white/80">{L("today.eaten")}</dt>
              <dd className="font-bold">{cal.eaten} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-white/80">{L("today.target")}</dt>
              <dd className="font-bold">{cal.target} kcal</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-white/80">{L("today.budgetLeft")}</dt>
              <dd className="font-bold">
                {ctx.budget.remaining === null ? (
                  <Link href="/onboarding" className="underline">
                    {L("today.set")}
                  </Link>
                ) : (
                  money(ctx.budget.remaining)
                )}
              </dd>
            </div>
          </dl>
        </div>
        <div className="relative mt-4 grid grid-cols-3 gap-3">
          {(
            [
              ["proteinG", "Protein"],
              ["carbsG", "Carbs"],
              ["fatG", "Fat"],
            ] as const
          ).map(([key, label]) => {
            const m = macro(key);
            return (
              <div key={key} className="rounded-2xl bg-white/15 p-2 backdrop-blur">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-white/80">{label}</div>
                <div className="mt-1 h-1.5 rounded-full bg-white/25">
                  <div className="h-1.5 rounded-full bg-white" style={{ width: `${Math.min(100, m.ratio * 100)}%` }} />
                </div>
                <div className="mt-1 text-xs font-bold">
                  {m.eaten}/{m.target} g
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick actions */}
      <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2">
        <QuickTile href="/meals?voice=1" emoji="🎤" label={p.language === "ml" ? "പറയൂ" : "Say it"} tone="from-violet-500 to-fuchsia-500" testId="today-voice" />
        <QuickTile href="/ask" emoji="🤔" label={p.language === "ml" ? "എന്ത് കഴിക്കണം?" : "Help me pick"} tone="from-rose-500 to-orange-400" testId="today-ask" />
        <QuickTile href="/delivery" emoji="🛵" label={L("today.orderFood")} tone="from-amber-400 to-orange-500" />
        <QuickTile href="/companion" emoji="💬" label={L("today.askCoach")} tone="from-sky-500 to-indigo-500" />
      </nav>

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
        <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
          <h2 className="font-semibold">{L("today.meals")}</h2>
          <Link href="/calendar" className="text-sm font-semibold text-brand-700" data-testid="today-calendar">
            📅 {p.language === "ml" ? "കലണ്ടർ" : "Calendar"}
          </Link>
        </div>
        <ul className="divide-y divide-stone-100">
          {SLOTS.map(({ slot, emoji, bg }) => {
            const label = L(`slot.${slot}`);
            const logged = ctx.today.meals.filter((m) => m.slot === slot);
            const planned = todayPlan?.meals.find((m) => m.slot === slot);
            const kcal = logged.reduce((s, m) => s + m.calories, 0);
            const share = allowanceFor(ctx.allowances, slot);
            return (
              <li key={slot} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${bg} text-2xl`} aria-hidden>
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
                    <div className="flex flex-wrap gap-x-2 text-sm">
                      {logged.map((m) => (
                        <Link key={m.id} href={`/meals?edit=${m.id}#history`} className="truncate text-stone-600 underline decoration-stone-300 underline-offset-2" data-testid="today-meal">
                          {m.title} ✎
                        </Link>
                      ))}
                    </div>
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
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-teal-500 text-2xl leading-none text-white shadow-sm"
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
