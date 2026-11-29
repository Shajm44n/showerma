import { Meter } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { cohorts, funnel } from "@/lib/queries";

export default async function Retention({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const days = [30, 90, 365].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 90;
  const [steps, weeks] = await Promise.all([funnel(days), cohorts()]);
  const top = steps[0]?.users ?? 0;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Funnel &amp; retention</h1>
      <section className="card overflow-x-auto">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">From sign-up to habit</h2>
          <div className="flex gap-2 text-sm">
            {[30, 90, 365].map((d) => (
              <a key={d} href={`/retention?days=${d}`} className={d === days ? "pill" : "link"}>
                {d} days
              </a>
            ))}
          </div>
        </div>
        <table className="data">
          <thead>
            <tr>
              <th>Step (people who signed up in the last {days} days)</th>
              <th className="num">People</th>
              <th className="num">Of sign-ups</th>
              <th className="w-40"></th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.step}>
                <td>{s.step}</td>
                <td className="num">{s.users}</td>
                <td className="num">{top ? `${Math.round((s.users / top) * 100)}%` : "–"}</td>
                <td>
                  <Meter value={s.users} max={top} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card overflow-x-auto">
        <h2 className="mb-1 font-semibold">Weekly retention</h2>
        <p className="muted mb-2 text-sm">Share of each week&apos;s sign-ups who were active (used the app or logged a meal) in each week after joining.</p>
        <table className="data">
          <thead>
            <tr>
              <th>Joined week of</th>
              <th className="num">People</th>
              {Array.from({ length: 8 }, (_, i) => (
                <th key={i} className="num">
                  Wk {i}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((c) => (
              <tr key={c.week}>
                <td>{c.week}</td>
                <td className="num">{c.size}</td>
                {c.weeks.map((n, i) => {
                  const elapsed = Math.floor((Date.now() - Date.parse(c.week)) / 604_800_000);
                  if (i > elapsed) return <td key={i} />;
                  const share = c.size ? (n ?? 0) / c.size : 0;
                  return (
                    <td key={i} className="num" style={{ background: `color-mix(in srgb, var(--brand) ${Math.round(share * 45)}%, transparent)` }}>
                      {Math.round(share * 100)}%
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
