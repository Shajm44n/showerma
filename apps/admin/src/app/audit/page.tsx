import { requireAdmin } from "@/lib/auth";
import { auditLog } from "@/lib/queries";

const ACTION: Record<string, string> = {
  login: "Signed in",
  login_failed: "Failed sign-in",
  view_text: "Viewed typed text",
  view_user: "Viewed a user",
};

export default async function Audit() {
  await requireAdmin();
  const rows = await auditLog();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Audit log</h1>
      <p className="muted text-sm">Who looked at what in this admin app (latest 200).</p>
      <section className="card overflow-x-auto">
        <table className="data">
          <thead>
            <tr>
              <th>When</th>
              <th>Admin</th>
              <th>Action</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="whitespace-nowrap">{r.at}</td>
                <td>{r.admin}</td>
                <td style={{ color: r.action === "login_failed" ? "var(--bad)" : undefined }}>{ACTION[r.action] ?? r.action}</td>
                <td className="muted">{r.target ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
