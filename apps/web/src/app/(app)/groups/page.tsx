import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { careSummary } from "@/lib/summary";
import { GroupForms, LeaveGroup } from "./GroupForms";
import { FlameIcon } from "@/components/Icons";

export const metadata = { title: "Groups · FitEat" };

/** Group challenges: a friendly leaderboard of logging streaks and points (never weight lost). */
export default async function GroupsPage() {
  const userId = await requireUserId();
  const memberships = await db.groupMember.findMany({
    where: { userId },
    include: { group: { include: { members: { select: { userId: true } } } } },
    orderBy: { joinedAt: "asc" },
  });
  const ids = [...new Set(memberships.flatMap((m) => m.group.members.map((x) => x.userId)))];
  const summaries = new Map(await Promise.all(ids.map(async (id) => [id, await careSummary(id)] as const)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Group challenges</h1>
        <p className="text-sm text-stone-600">
          Ranked by logging streak and points, never by weight lost. Members see only names, streaks and points.
        </p>
      </div>

      {memberships.map(({ group }) => {
        const rows = group.members
          .map((m) => ({ id: m.userId, s: summaries.get(m.userId) }))
          .filter((r) => r.s)
          .sort((a, b) => b.s!.streak - a.s!.streak || b.s!.points - a.s!.points);
        return (
          <section key={group.id} className="card space-y-3" data-testid="group">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{group.name}</h2>
              <span className="text-sm text-stone-600">
                Code <b className="font-mono tracking-widest" data-testid="group-code">{group.code}</b> · {group.members.length} member
                {group.members.length === 1 ? "" : "s"}
              </span>
            </div>
            <ol className="divide-y divide-stone-100">
              {rows.map((r, i) => (
                <li key={r.id} className={`flex items-center gap-3 py-2 ${r.id === userId ? "font-semibold" : ""}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums ${["bg-amber-400 text-amber-950", "bg-stone-300 text-stone-800", "bg-orange-300 text-orange-950"][i] ?? "bg-stone-100 text-stone-600"}`}>{i + 1}</span>
                  <span className="flex-1">
                    {r.s!.name}
                    {r.id === userId ? " (you)" : ""}
                  </span>
                  <span className="chip bg-orange-100 px-2 py-0.5 text-sm text-orange-800"><FlameIcon size={14} className="mr-0.5" />{r.s!.streak}</span>
                  <span className="w-16 text-right text-sm text-stone-600">{r.s!.points} pts</span>
                </li>
              ))}
            </ol>
            <LeaveGroup id={group.id} owner={group.ownerId === userId} />
          </section>
        );
      })}

      <GroupForms />
    </div>
  );
}
