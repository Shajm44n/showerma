import { Meter } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { ACTIONS, featureName } from "@/lib/privacy";
import { featureUsage, type FeatureRow } from "@/lib/queries";

const KINDS = [
  ["api", "Features (server calls)"],
  ["action", "In-app actions"],
  ["view", "Screens opened"],
] as const;

export default async function Features() {
  await requireAdmin();
  const rows = await featureUsage();
  // Group routes that map to the same feature name.
  const grouped = new Map<string, FeatureRow & { routes: string[] }>();
  for (const r of rows) {
    const name = r.kind === "api" ? featureName(r.key) : r.kind === "action" ? (ACTIONS[r.key] ?? r.key) : r.key;
    const id = `${r.kind}|${name}`;
    const g = grouped.get(id);
    if (!g) grouped.set(id, { ...r, key: name, routes: [r.key] });
    else {
      g.events7 += r.events7;
      g.events30 += r.events30;
      g.errors30 += r.errors30;
      g.users7 = Math.max(g.users7, r.users7);
      g.users30 = Math.max(g.users30, r.users30);
      g.routes.push(r.key);
    }
  }
  const all = [...grouped.values()];
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Features</h1>
      <p className="muted text-sm">Last 30 days. &quot;People&quot; counts distinct users; for features with several routes it shows the busiest route.</p>
      {KINDS.map(([kind, title]) => {
        const list = all.filter((r) => r.kind === kind).sort((a, b) => b.users30 - a.users30 || b.events30 - a.events30);
        const max = Math.max(1, ...list.map((r) => r.users30));
        return (
          <section key={kind} className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold">{title}</h2>
            {list.length === 0 ? (
              <p className="muted text-sm">Nothing recorded yet.</p>
            ) : (
              <table className="data">
                <thead>
                  <tr>
                    <th>{kind === "view" ? "Screen" : "Feature"}</th>
                    <th className="num">People, 30d</th>
                    <th className="w-32"></th>
                    <th className="num">People, 7d</th>
                    <th className="num">Uses, 30d</th>
                    {kind === "api" && <th className="num">Typical time</th>}
                    {kind === "api" && <th className="num">Errors</th>}
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.key}>
                      <td title={r.routes.join("\n")}>{r.key}</td>
                      <td className="num">{r.users30}</td>
                      <td>
                        <Meter value={r.users30} max={max} />
                      </td>
                      <td className="num">{r.users7}</td>
                      <td className="num">{r.events30}</td>
                      {kind === "api" && <td className="num">{r.p50ms === null ? "–" : r.p50ms >= 1000 ? `${(r.p50ms / 1000).toFixed(1)} s` : `${r.p50ms} ms`}</td>}
                      {kind === "api" && (
                        <td className="num" style={{ color: r.errors30 ? "var(--bad)" : undefined }}>
                          {r.errors30}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
    </div>
  );
}
