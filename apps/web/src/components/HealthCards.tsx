import { daysUntil, GLP1_TIPS, OCCASIONS, occasionTips, type OccasionKind } from "@fiteat/core";
import Link from "next/link";
import type { UserContext } from "@/lib/context";

/** Blood re-test reminder: shown when a test is due within 14 days or overdue (or always, with `always`). */
export function RetestCard({ ctx, always = false }: { ctx: UserContext; always?: boolean }) {
  if (!ctx.labNextDue) return null;
  const days = daysUntil(ctx.labNextDue, ctx.todayDate);
  if (!always && days > 14) return null;
  const booking = process.env.LAB_BOOKING_URL;
  const abnormal = ctx.labs?.flags.some((f) => f.status !== "normal");
  return (
    <section className={`card space-y-2 ${days <= 0 ? "border-amber-300 bg-amber-50" : ""}`} data-testid="retest-card">
      <h2 className="font-semibold">🩸 Next blood test</h2>
      <p className="text-sm">
        {days < 0 ? (
          <>
            <b>Overdue by {-days} days</b> (due {ctx.labNextDue}).
          </>
        ) : days === 0 ? (
          <b>Due today.</b>
        ) : (
          <>
            Due in <b>{days} days</b> ({ctx.labNextDue}).
          </>
        )}{" "}
        {abnormal ? "Some values were out of range, so re-check every 3 months." : "Everything looked fine, so a 6-monthly check is enough."}{" "}
        Ask your doctor which tests to repeat.
      </p>
      <div className="flex flex-wrap gap-2">
        {booking && (
          <a href={booking} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Book a home test
          </a>
        )}
        <Link href="/health" className="btn-secondary">
          Upload new report
        </Link>
      </div>
    </section>
  );
}

export function Glp1Card() {
  return (
    <section className="card space-y-2" data-testid="glp1-card">
      <h2 className="font-semibold">💊 Eating well on GLP-1 medicine</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {GLP1_TIPS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="text-xs text-stone-500">General guidance, not medical advice. Tell your doctor about side effects.</p>
    </section>
  );
}

/** Before / on the day / after tips for the nearest feast within a week. */
export function OccasionCard({ ctx, occasion }: { ctx: UserContext; occasion: { kind: string; date: string } }) {
  const kind = occasion.kind as OccasionKind;
  if (!OCCASIONS[kind]) return null;
  const days = daysUntil(occasion.date, ctx.todayDate);
  const tips = occasionTips(kind, { lowGi: ctx.labs?.constraints.includes("low_gi"), onGlp1: ctx.profile.onGlp1 });
  const phase = days > 0 ? { title: `${days === 1 ? "Tomorrow" : `In ${days} days`}: get ready`, list: tips.before } : days === 0 ? { title: "Today: enjoy it", list: tips.onTheDay } : { title: "Back on track", list: tips.after };
  return (
    <section className="card space-y-2" data-testid="occasion-card">
      <h2 className="font-semibold">
        🎉 {OCCASIONS[kind].label} <span className="text-sm font-normal text-stone-500">· {phase.title}</span>
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {phase.list.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {days > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-brand-700">On the day</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {tips.onTheDay.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
