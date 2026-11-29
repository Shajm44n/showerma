import Link from "next/link";
import { DailyBars, Stat } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { featureName } from "@/lib/privacy";
import { dailyActive, errors, overview } from "@/lib/queries";

export default async function Overview() {
  await requireAdmin();
  const [o, days, errs] = await Promise.all([overview(), dailyActive(30), errors()]);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Overview</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Users" value={o.users} sub={`${o.new7} new this week`} />
        <Stat label="Finished profile" value={o.onboarded} sub={`${pct(o.onboarded, o.users)} of users`} />
        <Stat label="Active today" value={o.dau} sub={`${o.wau} this week · ${o.mau} in 30 days`} />
        <Stat label="Stickiness" value={pct(o.dau, o.mau)} sub="active today ÷ active in 30 days" />
        <Stat label="Meals logged" value={o.meals7} sub="last 7 days" />
        <Stat label="Coach messages" value={o.coach7} sub="last 7 days" />
        <Stat label="Server errors" value={o.errors7} sub={`${pct(o.errors7, o.calls7)} of ${o.calls7.toLocaleString("en-IN")} calls, 7 days`} />
        <Stat label="Analytics off" value={o.optedOut} sub="users who opted out" />
      </div>
      <section className="card">
        <h2 className="mb-2 font-semibold">Active users per day</h2>
        <DailyBars label="Active users" data={days.map((d) => ({ day: d.day, value: d.users }))} />
      </section>
      <section className="card">
        <h2 className="mb-2 font-semibold">Sign-ups per day</h2>
        <DailyBars label="Sign-ups" data={days.map((d) => ({ day: d.day, value: d.signups }))} />
      </section>
      <section className="card overflow-x-auto">
        <h2 className="mb-2 font-semibold">Failed requests, last 7 days</h2>
        {errs.length === 0 ? (
          <p className="muted text-sm">None.</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Route</th>
                <th className="num">Status</th>
                <th className="num">Count</th>
                <th>Last</th>
              </tr>
            </thead>
            <tbody>
              {errs.map((e) => (
                <tr key={`${e.path}${e.status}`}>
                  <td>{featureName(e.path)}</td>
                  <td className="muted">{e.path}</td>
                  <td className="num" style={{ color: Number(e.status) >= 500 ? "var(--bad)" : "var(--warn)" }}>
                    {e.status}
                  </td>
                  <td className="num">{e.n}</td>
                  <td>{e.last}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted mt-2 text-xs">
          4xx are usually expected (wrong password, invalid input); watch 5xx. See <Link className="link" href="/features">Features</Link> for usage.
        </p>
      </section>
    </div>
  );
}
