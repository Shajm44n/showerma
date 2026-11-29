import { addDaysTo, DAY_STATUS_LABEL, dayStatus, monthGrid, type DayStatus, type DayTotals } from "@fiteat/core";
import Link from "next/link";

export const STATUS_STYLE: Record<DayStatus, string> = {
  on: "bg-emerald-500 text-white",
  over: "bg-amber-400 text-amber-950",
  light: "bg-sky-200 text-sky-900",
  partial: "bg-stone-200 text-stone-700",
  none: "bg-white text-stone-400 ring-1 ring-inset ring-stone-200",
};
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Month calendar, each day coloured by how it went against the calorie target. */
export function MonthGrid({
  month,
  days,
  target,
  today,
  selected,
  hrefFor,
  compact = false,
}: {
  month: string;
  days: Map<string, DayTotals>;
  target: number;
  today: string;
  selected?: string | null;
  hrefFor: (day: string) => string;
  compact?: boolean;
}) {
  return (
    <div className={`grid grid-cols-7 text-center ${compact ? "gap-1" : "gap-1.5"}`} role="grid">
      {WEEKDAYS.map((w, i) => (
        <div key={i} className="text-[11px] font-semibold text-stone-400">
          {w}
        </div>
      ))}
      {monthGrid(month)
        .flat()
        .map((d, i) => {
          if (!d) return <div key={i} />;
          const future = d > today;
          const status = future ? "none" : dayStatus(days.get(d) ?? { meals: 0, calories: 0, cost: 0 }, target);
          return (
            <Link
              key={d}
              href={future ? "#" : hrefFor(d)}
              aria-label={`${d}: ${DAY_STATUS_LABEL[status]}`}
              aria-current={d === selected ? "date" : undefined}
              data-testid={`day-${d}`}
              data-status={status}
              className={`flex aspect-square items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition ${STATUS_STYLE[status]} ${
                future ? "pointer-events-none opacity-40" : "active:scale-95"
              } ${d === today ? "ring-2 ring-stone-900 ring-offset-1" : ""} ${d === selected ? "outline outline-2 outline-offset-2 outline-brand-600" : ""}`}
            >
              {Number(d.slice(8))}
            </Link>
          );
        })}
    </div>
  );
}

export function StatusLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600" aria-label="Legend">
      {(["on", "over", "light", "partial", "none"] as DayStatus[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded ${STATUS_STYLE[s]}`} />
          {DAY_STATUS_LABEL[s]}
        </li>
      ))}
    </ul>
  );
}

/** Last 7 days as a strip of coloured day chips (Today screen). */
export function WeekStrip({ days, target, today }: { days: Map<string, DayTotals>; target: number; today: string }) {
  const list = Array.from({ length: 7 }, (_, i) => addDaysTo(today, i - 6));
  return (
    <div className="grid grid-cols-7 gap-1.5" data-testid="week-strip">
      {list.map((d) => {
        const status = dayStatus(days.get(d) ?? { meals: 0, calories: 0, cost: 0 }, target);
        const wd = new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "narrow", timeZone: "UTC" });
        return (
          <Link
            key={d}
            href={`/calendar?month=${d.slice(0, 7)}&day=${d}`}
            aria-label={`${d}: ${DAY_STATUS_LABEL[status]}`}
            data-status={status}
            className="flex flex-col items-center gap-1"
          >
            <span className="text-[11px] font-medium text-stone-500">{wd}</span>
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${STATUS_STYLE[status]} ${d === today ? "ring-2 ring-stone-900 ring-offset-1" : ""}`}>
              {Number(d.slice(8))}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
