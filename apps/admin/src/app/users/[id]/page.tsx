import Link from "next/link";
import { notFound } from "next/navigation";
import { Stat } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/db";
import { ACTIONS, featureName, pseudonym, redact, TEXT_FEATURES } from "@/lib/privacy";
import { textFeed, userDetail } from "@/lib/queries";

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[a-z0-9_-]{8,40}$/i.test(id)) notFound();
  const detail = await userDetail(id);
  if (!detail) notFound();
  const { user, events } = detail;
  const texts = user.opted_out ? [] : await textFeed({ userId: id, limit: 100 });
  await audit(admin, "view_user", pseudonym(id));

  const describe = (e: (typeof events)[number]) => {
    if (e.name === "api") return `${featureName(e.path)}${Number(e.props?.status) >= 400 ? ` (failed: ${e.props?.status})` : ""}`;
    if (e.name === "view") return `Opened ${e.path}`;
    if (e.name === "text") return `Typed: ${TEXT_FEATURES[String(e.props?.feature)] ?? e.props?.feature}`;
    return ACTIONS[e.name] ?? e.name;
  };

  return (
    <div className="space-y-5">
      <Link href="/users" className="link text-sm">
        ← Users
      </Link>
      <h1 className="text-2xl font-bold">
        {pseudonym(user.id)} {user.opted_out && <span className="pill align-middle">analytics off</span>}
      </h1>
      <p className="muted text-sm">
        Joined {user.joined} · {[user.age && `${user.age} y`, user.sex, user.goal, user.activity, user.region, user.diet, user.language].filter(Boolean).join(" · ") || "profile not finished"}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Meals" value={Number(user.meals)} />
        <Stat label="Plans" value={Number(user.plans)} />
        <Stat label="Coach messages" value={Number(user.coach)} />
        <Stat label="Weights" value={Number(user.weights)} />
        <Stat label="Blood reports" value={Number(user.labs)} />
      </div>
      {user.opted_out ? (
        <p className="card text-sm">This person turned analytics off, so their activity and text aren&apos;t shown.</p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold">Recent activity</h2>
            {events.length === 0 ? (
              <p className="muted text-sm">Nothing recorded yet.</p>
            ) : (
              <table className="data">
                <tbody>
                  {events.map((e, i) => (
                    <tr key={i}>
                      <td className="whitespace-nowrap">{e.at}</td>
                      <td>{describe(e)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold">What they typed</h2>
            {texts.length === 0 ? (
              <p className="muted text-sm">Nothing yet.</p>
            ) : (
              <table className="data">
                <tbody>
                  {texts.map((t, i) => (
                    <tr key={i}>
                      <td className="whitespace-nowrap">{t.at}</td>
                      <td className="muted whitespace-nowrap">{TEXT_FEATURES[t.feature] ?? t.feature}</td>
                      <td className="break-words">{redact(t.text ?? "").slice(0, 600)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
