import { careSummary } from "@/lib/summary";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { CheerForm, InviteForm, RemoveLink } from "./FamilyForms";
import { FlameIcon } from "@/components/Icons";

export const metadata = { title: "Family care · FitEat" };

export default async function FamilyPage() {
  const userId = await requireUserId();
  const [carers, caring] = await Promise.all([
    db.familyLink.findMany({ where: { userId }, include: { carer: { select: { email: true } } }, orderBy: { createdAt: "asc" } }),
    db.familyLink.findMany({ where: { carerId: userId, status: "active" }, orderBy: { createdAt: "asc" } }),
  ]);
  const summaries = await Promise.all(caring.map(async (l) => ({ link: l, s: await careSummary(l.userId) })));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Family care</h1>
        <p className="text-sm text-stone-600">
          Let a son, daughter or spouse follow your progress and cheer you on, even from far away. They see your calories, meals
          logged, streak and weight. They never see your photos, chat or blood report values.
        </p>
      </div>

      {summaries.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">People you care for</h2>
          {summaries.map(({ link, s }) => (
            <div key={link.id} className="card space-y-3" data-testid="care-summary">
              {s ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-semibold">{s.name}</h3>
                    <span className="chip bg-orange-100 px-3 py-1 text-sm text-orange-800"><FlameIcon size={14} className="mr-0.5" />{s.streak}</span>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <Stat label="Today" value={`${s.calories.eaten} / ${s.calories.target} kcal`} />
                    <Stat label="Meals logged" value={String(s.meals)} />
                    <Stat label="Weight" value={`${s.weight.now} kg${s.weight.target ? ` → ${s.weight.target}` : ""}`} />
                    <Stat label="Blood values to watch" value={s.labFlags ? `${s.labFlags}` : "None"} />
                  </dl>
                  {s.meals === 0 && <p className="text-sm text-amber-800">No meals logged today yet. A gentle reminder might help.</p>}
                  <CheerForm toUserId={link.userId} />
                </>
              ) : (
                <p className="text-sm text-stone-500">They haven&apos;t finished setting up FitEat yet.</p>
              )}
              <RemoveLink id={link.id} label="Stop following" />
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">Invite someone to follow you</h2>
        <InviteForm />
        {carers.length > 0 && (
          <ul className="divide-y divide-stone-100 text-sm">
            {carers.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {c.relation} · {c.carer?.email ?? c.inviteEmail}{" "}
                  <span className={`chip px-2 py-0.5 text-xs ${c.status === "active" ? "bg-brand-100 text-brand-700" : "bg-stone-100 text-stone-600"}`}>
                    {c.status === "active" ? "Following" : "Invited"}
                  </span>
                </span>
                <RemoveLink id={c.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
