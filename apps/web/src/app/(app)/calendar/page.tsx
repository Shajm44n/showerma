import {
  DAY_STATUS_LABEL,
  dayIn,
  dayStatus,
  FoodItemSchema,
  formatMoney,
  monthGrid,
  shiftMonth,
  summarizeMonth,
  zonedTime,
  type DayStatus,
  type DayTotals,
  type MealSlot,
} from "@fiteat/core";
import Link from "next/link";
import { z } from "zod";
import { userTimeZone } from "@/lib/context";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { MealHistory } from "../meals/MealHistory";

export const metadata = { title: "Calendar · FitEat" };

const STATUS_STYLE: Record<DayStatus, string> = {
  on: "bg-emerald-500 text-white",
  over: "bg-amber-400 text-amber-950",
  light: "bg-sky-200 text-sky-900",
  partial: "bg-stone-200 text-stone-700",
  none: "bg-white text-stone-400 ring-1 ring-stone-200",
};
const STATUS_EMOJI: Record<DayStatus, string> = { on: "🎯", over: "🔺", light: "🔹", partial: "✏️", none: "" };
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const SLOT_LABELS: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", dinner: "Dinner" };

/** Month calendar: each day coloured by how it went; tap a day to see, edit or add its meals. */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const { userId, ctx } = await requireContext();
  const tz = userTimeZone(ctx.profile);
  const today = dayIn(new Date(), tz);
  const sp = await searchParams;
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today.slice(0, 7);
  const selected = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) && sp.day.startsWith(month) ? sp.day : null;
  const target = ctx.macros.calories;
  const budget = ctx.profile.dailyBudget ?? null;
  const money = (n: number) => formatMoney(n, ctx.profile.currency);

  const meals = await db.meal.findMany({
    where: { userId, eatenAt: { gte: zonedTime(`${month}-01`, 0, 0, tz), lt: zonedTime(`${shiftMonth(month, 1)}-01`, 0, 0, tz) } },
    orderBy: { eatenAt: "asc" },
  });
  const days = new Map<string, DayTotals>();
  for (const m of meals) {
    const k = dayIn(m.eatenAt, tz);
    const d = days.get(k) ?? { meals: 0, calories: 0, cost: 0 };
    d.meals++;
    d.calories += m.calories;
    d.cost += m.cost ?? 0;
    days.set(k, d);
  }
  const summary = summarizeMonth(days, target, budget);
  const monthName = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const sel = selected ? (days.get(selected) ?? { meals: 0, calories: 0, cost: 0 }) : null;
  const selMeals = selected ? meals.filter((m) => dayIn(m.eatenAt, tz) === selected) : [];
  const pretty = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Your month</h1>
        <Link href="/progress" className="btn-secondary !min-h-10">
          🏆 Progress
        </Link>
      </div>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <Link href={`/calendar?month=${shiftMonth(month, -1)}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-lg" aria-label="Previous month">
            ‹
          </Link>
          <h2 className="text-lg font-bold" data-testid="month-name">
            {monthName}
          </h2>
          {month < today.slice(0, 7) ? (
            <Link href={`/calendar?month=${shiftMonth(month, 1)}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-lg" aria-label="Next month">
              ›
            </Link>
          ) : (
            <span className="h-10 w-10" />
          )}
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center" role="grid" aria-label={monthName}>
          {WEEKDAYS.map((w, i) => (
            <div key={i} className="text-xs font-semibold text-stone-400">
              {w}
            </div>
          ))}
          {monthGrid(month)
            .flat()
            .map((d, i) => {
              if (!d) return <div key={i} />;
              const totals = days.get(d) ?? { meals: 0, calories: 0, cost: 0 };
              const future = d > today;
              const status = future ? "none" : dayStatus(totals, target);
              return (
                <Link
                  key={d}
                  href={future ? "#" : `/calendar?month=${month}&day=${d}`}
                  aria-label={`${d}: ${DAY_STATUS_LABEL[status]}`}
                  aria-current={d === selected ? "date" : undefined}
                  data-testid={`day-${d}`}
                  data-status={status}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl text-sm font-bold transition ${STATUS_STYLE[status]} ${future ? "pointer-events-none opacity-40" : "active:scale-95"} ${
                    d === today ? "ring-2 ring-stone-900 ring-offset-1" : ""
                  } ${d === selected ? "outline outline-2 outline-offset-2 outline-brand-600" : ""}`}
                >
                  {Number(d.slice(8))}
                  {STATUS_EMOJI[status] && <span className="text-[9px] leading-none">{STATUS_EMOJI[status]}</span>}
                </Link>
              );
            })}
        </div>

        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600" aria-label="Legend">
          {(["on", "over", "light", "partial", "none"] as DayStatus[]).map((s) => (
            <li key={s} className="flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded ${STATUS_STYLE[s]}`} />
              {DAY_STATUS_LABEL[s]}
            </li>
          ))}
        </ul>
      </section>

      {selected && sel && (
        <section className="card space-y-3" data-testid="day-panel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{pretty(selected)}</h2>
            <span className={`chip px-3 py-1 ${STATUS_STYLE[dayStatus(sel, target)]}`}>{DAY_STATUS_LABEL[dayStatus(sel, target)]}</span>
          </div>
          <p className="text-sm text-stone-600">
            {Math.round(sel.calories)} of {target} kcal{sel.cost > 0 ? ` · spent ${money(sel.cost)}${budget ? ` of ${money(budget)}` : ""}` : ""}
          </p>
          <MealHistory
            meals={selMeals.map((m) => ({
              id: m.id,
              title: m.title,
              slot: m.slot as MealSlot,
              items: z.array(FoodItemSchema).catch([]).parse(m.items),
              calories: m.calories,
              cost: m.cost,
              photoPath: m.photoPath,
              eatenAt: m.eatenAt.toISOString(),
            }))}
            slotLabels={SLOT_LABELS}
            lang={ctx.profile.language}
            allowances={[]}
            currency={ctx.profile.currency}
            timeZone={tz}
          />
          <Link href={`/meals?date=${selected}`} className="btn w-full" data-testid="log-for-day">
            + Log a meal for this day
          </Link>
        </section>
      )}

      <section className="card" data-testid="month-summary">
        <h2 className="mb-3 font-bold">This month</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Days on target" value={`${summary.onTarget}`} tone="text-emerald-600" />
          <Stat label="Days logged" value={`${summary.logged}`} />
          <Stat label="Average" value={summary.avgCalories ? `${summary.avgCalories} kcal` : "-"} />
          <Stat label="Within budget" value={summary.budgetDays ? `${summary.withinBudget}/${summary.budgetDays} days` : "-"} />
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          Days are compared with your current target of {target} kcal. On target means within 10% either way; eating far less isn&apos;t a win.
        </p>
      </section>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 p-3">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className={`text-xl font-extrabold ${tone}`}>{value}</dd>
    </div>
  );
}
