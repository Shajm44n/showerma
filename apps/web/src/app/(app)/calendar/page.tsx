import { DAY_STATUS_LABEL, dayIn, dayStatus, FoodItemSchema, formatMoney, shiftMonth, summarizeMonth, type MealSlot } from "@fiteat/core";
import Link from "next/link";
import { z } from "zod";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@/components/Icons";
import { MonthGrid, STATUS_STYLE, StatusLegend } from "@/components/MonthGrid";
import { dayTotals, monthRange } from "@/lib/calendarData";
import { userTimeZone } from "@/lib/context";
import { requireContext } from "@/lib/page";
import { MealHistory } from "../meals/MealHistory";

export const metadata = { title: "Calendar · FitEat" };

const SLOT_LABELS: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", dinner: "Dinner", mid_morning: "Mid-morning", late_night: "Late night" };

/** Month calendar: each day coloured by how it went; tap a day to see, edit or add its meals. */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const { userId, ctx } = await requireContext();
  const tz = userTimeZone(ctx.profile);
  const today = dayIn(new Date(), tz);
  const sp = await searchParams;
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today.slice(0, 7);
  const selected = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) && sp.day.startsWith(month) ? sp.day : month === today.slice(0, 7) ? today : null;
  const target = ctx.macros.calories;
  const budget = ctx.profile.dailyBudget ?? null;
  const money = (n: number) => formatMoney(n, ctx.profile.currency);

  const { meals, days } = await dayTotals(userId, tz, ...monthRange(month));
  const summary = summarizeMonth(days, target, budget);
  const monthName = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const sel = selected ? (days.get(selected) ?? { meals: 0, calories: 0, cost: 0 }) : null;
  const selMeals = selected ? meals.filter((m) => dayIn(m.eatenAt, tz) === selected) : [];
  const pretty = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const navBtn = "flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700";

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <Link href={`/calendar?month=${shiftMonth(month, -1)}`} className={navBtn} aria-label="Previous month">
            <ChevronLeftIcon size={20} />
          </Link>
          <h2 className="text-base font-semibold" data-testid="month-name">
            {monthName}
          </h2>
          {month < today.slice(0, 7) ? (
            <Link href={`/calendar?month=${shiftMonth(month, 1)}`} className={navBtn} aria-label="Next month">
              <ChevronRightIcon size={20} />
            </Link>
          ) : (
            <span className="h-10 w-10" />
          )}
        </div>
        <MonthGrid month={month} days={days} target={target} today={today} selected={selected} hrefFor={(d) => `/calendar?month=${month}&day=${d}`} />
        <StatusLegend />
      </section>

      {selected && sel && (
        <section className="card space-y-3" data-testid="day-panel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">{selected === today ? "Today" : pretty(selected)}</h2>
            <span className={`chip px-3 py-1 ${STATUS_STYLE[dayStatus(sel, target)]}`}>{DAY_STATUS_LABEL[dayStatus(sel, target)]}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Calories" value={`${Math.round(sel.calories)}`} sub={`of ${target}`} />
            <Stat label="Meals" value={`${sel.meals}`} sub="logged" />
            <Stat label="Spent" value={sel.cost > 0 ? money(sel.cost) : "–"} sub={budget ? `of ${money(budget)}` : ""} />
          </div>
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
            <PlusIcon size={18} /> Log a meal for this day
          </Link>
        </section>
      )}

      <section className="card" data-testid="month-summary">
        <h2 className="mb-3 font-semibold">This month</h2>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Days on target" value={`${summary.onTarget}`} tone="text-emerald-600" />
          <Stat label="Days logged" value={`${summary.logged}`} />
          <Stat label="Average" value={summary.avgCalories ? `${summary.avgCalories}` : "–"} sub="kcal a day" />
          <Stat label="Within budget" value={summary.budgetDays ? `${summary.withinBudget}/${summary.budgetDays}` : "–"} sub="days" />
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          Compared with your current target of {target} kcal. On target means within 10% either way; eating far less isn&apos;t a win.
        </p>
      </section>
    </div>
  );
}

function Stat({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 p-3">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${tone}`}>{value}</dd>
      {sub && <dd className="text-[11px] text-stone-400">{sub}</dd>}
    </div>
  );
}
