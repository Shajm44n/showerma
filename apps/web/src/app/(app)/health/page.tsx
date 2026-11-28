import { CONSTRAINT_GUIDANCE, OCCASIONS, type OccasionKind } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { Glp1Card, RetestCard } from "@/components/HealthCards";
import { LabFlags } from "@/components/LabFlags";
import { LabTrends } from "@/components/LabTrends";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { ActivityLogger } from "./ActivityLogger";
import { LabUpload } from "./LabUpload";
import { OccasionPlanner, RemoveOccasion } from "./OccasionPlanner";
import { WeightForm } from "./WeightForm";

export default async function HealthPage() {
  const { userId, ctx } = await requireContext();
  const [activities, reports, occasions] = await Promise.all([
    db.activity.findMany({ where: { userId, date: new Date(`${ctx.todayDate}T00:00:00Z`) }, orderBy: { id: "asc" } }),
    db.labReport.findMany({ where: { userId, confirmed: true }, orderBy: { createdAt: "asc" }, take: 12 }),
    db.occasion.findMany({ where: { userId, kind: { in: Object.keys(OCCASIONS) }, date: { gte: new Date(`${ctx.todayDate}T00:00:00Z`) } }, orderBy: { date: "asc" } }),
  ]);
  const reportDate = (r: { takenOn: string | null; createdAt: Date }) => r.takenOn?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? r.createdAt.toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Health</h1>
        <Link href="/report" className="btn-secondary" data-testid="doctor-link">
          🩺 Share with my doctor
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Body</h2>
          <p className="text-sm">
            BMI <b>{ctx.bmi}</b> (<span className="capitalize">{ctx.bmiCategory}</span>) · {ctx.profile.heightCm} cm · {ctx.profile.weightKg} kg
          </p>
          <WeightForm />
        </section>
        <section className="card space-y-3" id="activity">
          <h2 className="font-semibold">Exercise today</h2>
          {ctx.activity.minutes > 0 && (
            <p className="text-sm">
              {ctx.activity.minutes} min · ~{ctx.activity.burned} kcal burned · <b>+{ctx.activity.bonus} kcal</b> added to today&apos;s target
            </p>
          )}
          <ActivityLogger today={activities} lang={ctx.profile.language} />
        </section>
        <section className="card space-y-3">
          <h2 className="font-semibold">What your blood report means for your food</h2>
          {ctx.labs ? (
            <>
              {ctx.labsTakenOn && <p className="text-xs text-stone-500">Report date: {ctx.labsTakenOn}</p>}
              <LabFlags flags={ctx.labs.flags} showNormal />
              {ctx.labs.constraints.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {ctx.labs.constraints.map((c) => (
                    <li key={c}>{CONSTRAINT_GUIDANCE[c]}</li>
                  ))}
                </ul>
              )}
              <AiNotice compact />
              {ctx.labs.needsDoctor && (
                <p className="text-sm font-medium text-red-700">Some values need a doctor&apos;s review. Please share this report with your doctor.</p>
              )}
              {ctx.labs.uninterpreted.length > 0 && (
                <p className="text-xs text-stone-500">Not interpreted: {ctx.labs.uninterpreted.map((m) => m.name).join(", ")}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-stone-500">No confirmed report yet.</p>
          )}
        </section>
        <section className="card space-y-3">
          <h2 className="font-semibold">Your results over time</h2>
          <LabTrends reports={reports.map((r) => ({ date: reportDate(r), markers: r.markers }))} />
        </section>
      </div>

      <RetestCard ctx={ctx} always />

      <section className="card">
        <h2 className="font-semibold">Upload a blood report</h2>
        <p className="mb-3 text-sm text-stone-600">
          A PDF, a photo, or a screenshot. The AI reads the values and you check them before they are used. FitEat gives food
          guidance only; your doctor interprets your results.
        </p>
        <LabUpload />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Feasts coming up</h2>
        <p className="text-sm text-stone-600">A big sadya, a wedding, a party or a trip? Add it and FitEat shows you how to enjoy it and get back on track.</p>
        {occasions.length > 0 && (
          <ul className="divide-y divide-stone-100 text-sm">
            {occasions.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2">
                <span>
                  {OCCASIONS[o.kind as OccasionKind]?.label ?? o.kind} · {o.date.toISOString().slice(0, 10)}
                </span>
                <RemoveOccasion id={o.id} />
              </li>
            ))}
          </ul>
        )}
        <OccasionPlanner today={ctx.todayDate} />
      </section>

      {ctx.profile.onGlp1 && <Glp1Card />}
    </div>
  );
}
