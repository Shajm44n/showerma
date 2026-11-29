import Link from "next/link";
import { Pager } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { pseudonym } from "@/lib/privacy";
import { users } from "@/lib/queries";

const SIZE = 50;
const SORTS = { recent: "Last active", joined: "Newest", meals: "Most meals" } as const;

export default async function Users({ searchParams }: { searchParams: Promise<{ sort?: string; offset?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "recent") as keyof typeof SORTS;
  const offset = Math.max(0, Number(sp.offset) || 0);
  const rows = await users({ sort, limit: SIZE, offset });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Users</h1>
      <div className="flex gap-2 text-sm">
        {Object.entries(SORTS).map(([k, v]) => (
          <a key={k} href={`/users?sort=${k}`} className={k === sort ? "pill" : "link"}>
            {v}
          </a>
        ))}
      </div>
      <section className="card overflow-x-auto">
        <table className="data">
          <thead>
            <tr>
              <th>ID</th>
              <th>Joined</th>
              <th>Last active</th>
              <th>Goal</th>
              <th>Region</th>
              <th>Diet</th>
              <th>Lang</th>
              <th className="num">Meals</th>
              <th className="num">Actions, 30d</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="whitespace-nowrap">
                  <Link className="link" href={`/users/${u.id}`}>
                    {pseudonym(u.id)}
                  </Link>
                  {u.opted_out && <span className="pill ml-1">analytics off</span>}
                </td>
                <td className="whitespace-nowrap">{u.joined}</td>
                <td className="whitespace-nowrap">{u.last_seen ?? "–"}</td>
                <td>{u.goal ?? "–"}</td>
                <td>{u.region ?? "–"}</td>
                <td>{u.diet ?? "–"}</td>
                <td>{u.language ?? "–"}</td>
                <td className="num">{u.meals}</td>
                <td className="num">{u.events30}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Pager base={`/users?sort=${sort}`} offset={offset} size={SIZE} count={rows.length} />
    </div>
  );
}
