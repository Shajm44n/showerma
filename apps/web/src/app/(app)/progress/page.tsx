import { dayIn, summarizeMonth } from "@fiteat/core";
import Link from "next/link";
import { AlertIcon, AwardIcon, CalendarIcon, FlameIcon, IconTile, LockIcon, UsersIcon } from "@/components/Icons";
import { MonthGrid, StatusLegend } from "@/components/MonthGrid";
import { dayTotals, monthRange } from "@/lib/calendarData";
import { userTimeZone } from "@/lib/context";
import { WeightChart } from "@/components/WeightChart";
import { requireContext } from "@/lib/page";
import { loadProgress } from "@/lib/progress";

export default async function ProgressPage() {
  const { userId, ctx } = await requireContext();
  const p = await loadProgress(userId, ctx);
  const tz = userTimeZone(ctx.profile);
  const today = dayIn(new Date(), tz);
  const month = today.slice(0, 7);
  const { days } = await dayTotals(userId, tz, ...monthRange(month));
  const month_ = summarizeMonth(days, ctx.macros.calories, ctx.profile.dailyBudget ?? null);
  const monthName = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const levelPct = Math.min(100, ((p.points - p.level.floor) / (p.level.next - p.level.floor)) * 100);
  const earned = p.badges.filter((b) => b.earned);
  const locked = p.badges.filter((b) => !b.earned);
  const goal = ctx.profile.goal;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Your progress</h1>
        <Link href="/groups" className="btn-secondary !min-h-10">
          <UsersIcon size={18} /> Groups
        </Link>
      </div>

      <section className="card space-y-3" data-testid="progress-calendar">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">{monthName}</h2>
          <span className="text-sm text-stone-600 tabular-nums">
            {month_.onTarget} on target · {month_.logged} logged
          </span>
        </div>
        <MonthGrid month={month} days={days} target={ctx.macros.calories} today={today} hrefFor={(d) => `/calendar?month=${month}&day=${d}`} compact />
        <StatusLegend />
        <Link href="/calendar" className="btn-secondary w-full" data-testid="calendar-link">
          <CalendarIcon size={18} /> Open calendar and day details
        </Link>
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-stone-500">Level {p.level.number}</div>
            <div className="text-xl font-bold">{p.level.name}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-brand-700">{p.points}</div>
            <div className="text-xs text-stone-500">points</div>
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-stone-100" role="progressbar" aria-valuenow={Math.round(levelPct)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-2.5 rounded-full bg-brand-500" style={{ width: `${levelPct}%` }} />
        </div>
        <p className="text-xs text-stone-500">{p.level.next - p.points} points to level {p.level.number + 1}</p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="rounded-xl bg-orange-50 p-3">
            <div className="flex items-center gap-1 text-2xl font-bold"><FlameIcon size={22} className="text-orange-500" />{p.streak}</div>
            <div className="text-xs text-stone-600">day streak</div>
          </div>
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="text-2xl font-bold">{p.bestStreak}</div>
            <div className="text-xs text-stone-600">best streak</div>
          </div>
        </div>
      </section>

      {goal.type !== "maintain" && p.goalProgress !== null && (
        <section className="card space-y-3">
          <h2 className="font-semibold">
            Goal: {goal.type === "lose" ? "lose" : "gain"} to {goal.targetWeightKg} kg
          </h2>
          <div className="h-3 rounded-full bg-stone-100">
            <div className="h-3 rounded-full bg-brand-500" style={{ width: `${Math.round(p.goalProgress * 100)}%` }} />
          </div>
          <p className="text-sm text-stone-600">{Math.round(p.goalProgress * 100)}% of the way · safe pace {ctx.target.weeklyChangeKg > 0 ? "+" : ""}{ctx.target.weeklyChangeKg} kg/week</p>
          {p.paceWarning && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><AlertIcon size={16} className="mr-1.5 inline align-[-3px]" />{p.paceWarning}</p>}
          <WeightChart points={ctx.weights} target={goal.targetWeightKg} />
          <Link href="/health" className="btn-secondary">
            Log weight
          </Link>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Badges <span className="text-sm font-normal text-stone-500">({earned.length}/{p.badges.length})</span>
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...earned, ...locked].map((b) => (
            <li key={b.id} className={`card !p-3 text-center ${b.earned ? "" : "opacity-60"}`} data-earned={b.earned}>
              <div className="flex justify-center">
                <IconTile tone={b.earned ? "bg-amber-50 text-amber-600" : "bg-stone-100 text-stone-400"} size={48} round>
                  {b.earned ? <AwardIcon size={24} /> : <LockIcon size={22} />}
                </IconTile>
              </div>
              <div className="mt-1 text-sm font-semibold">{b.title}</div>
              <div className="text-xs text-stone-500">{b.description}</div>
              {!b.earned && (
                <div className="mt-2">
                  <div className="h-1.5 rounded-full bg-stone-100">
                    <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(b.progress.current / b.progress.target) * 100}%` }} />
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {b.progress.current}/{b.progress.target}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-2 text-sm">
        <h2 className="font-semibold">How to earn points</h2>
        <ul className="space-y-1 text-stone-600">
          <li>Log a meal: 10 (up to 4 a day)</li>
          <li>Weigh in: 20 (once a day)</li>
          <li>Day within ±10% of your calorie target: 15</li>
          <li>Protein goal reached: 10</li>
          <li>Day within your food budget: 10</li>
          <li>Each badge: 50</li>
        </ul>
        <p className="text-xs text-stone-500">
          FitEat rewards steady habits, never eating less than your target. Weight milestones count only at a safe pace. Talk to
          your doctor before big changes.
        </p>
      </section>
    </div>
  );
}
