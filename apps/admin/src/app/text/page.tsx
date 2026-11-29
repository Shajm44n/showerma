import Link from "next/link";
import { Pager } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/db";
import { pseudonym, redact, TEXT_FEATURES } from "@/lib/privacy";
import { textFeed, topWords } from "@/lib/queries";

const SIZE = 50;

export default async function TextFeed({ searchParams }: { searchParams: Promise<{ feature?: string; q?: string; offset?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const feature = sp.feature && sp.feature in TEXT_FEATURES ? sp.feature : undefined;
  const search = sp.q?.trim().slice(0, 80) || undefined;
  const offset = Math.max(0, Number(sp.offset) || 0);
  const [rows, words] = await Promise.all([textFeed({ feature, search, limit: SIZE, offset }), offset ? Promise.resolve([]) : topWords()]);
  await audit(admin, "view_text", [feature, search, offset ? `offset ${offset}` : ""].filter(Boolean).join(" · ") || "all");
  const base = `/text?${new URLSearchParams({ ...(feature ? { feature } : {}), ...(search ? { q: search } : {}) })}`;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">What people type</h1>
      <p className="muted text-sm">
        Meal descriptions, questions, coach messages and meal names from people who haven&apos;t turned analytics off. Emails and phone numbers are removed.
      </p>
      <form className="flex flex-wrap gap-2" action="/text">
        <select name="feature" defaultValue={feature ?? ""} className="input">
          <option value="">All kinds</option>
          {Object.entries(TEXT_FEATURES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={search} placeholder="Search text" className="input flex-1" />
        <button className="btn">Filter</button>
      </form>
      {words.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Common words, last 30 days</h2>
          <div className="flex flex-wrap gap-2">
            {words.map((w) => (
              <Link key={w.word} href={`/text?q=${encodeURIComponent(w.word)}`} className="pill">
                {w.word} <span className="muted">{w.n}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="card overflow-x-auto">
        {rows.length === 0 ? (
          <p className="muted text-sm">Nothing yet.</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Kind</th>
                <th>Text</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.at}${i}`}>
                  <td className="whitespace-nowrap">{r.at}</td>
                  <td>
                    {r.userId ? (
                      <Link className="link" href={`/users/${r.userId}`}>
                        {pseudonym(r.userId)}
                      </Link>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="whitespace-nowrap">{TEXT_FEATURES[r.feature] ?? r.feature}</td>
                  <td className="max-w-xl break-words">{redact(r.text ?? "").slice(0, 600)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Pager base={base} offset={offset} size={SIZE} count={rows.length} />
    </div>
  );
}
