import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { hashToken } from "@/lib/tokens";
import { getProfile } from "@/lib/user";
import { AcceptInvite } from "../FamilyForms";

export default async function JoinFamilyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  await requireUserId();
  const { token = "" } = await searchParams;
  const link = token ? await db.familyLink.findUnique({ where: { tokenHash: hashToken(token) } }) : null;
  const name = link ? ((await getProfile(link.userId))?.name ?? "Someone") : null;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Family invite</h1>
      {link && link.status === "pending" ? (
        <div className="card space-y-3">
          <p>
            <b>{name}</b> invited you to follow their FitEat progress. You&apos;ll see their daily calories, meals logged, streak
            and weight, and you can send them cheers.
          </p>
          <AcceptInvite token={token} />
        </div>
      ) : (
        <p className="card text-sm">This invite link is not valid or was already used. Ask for a new one.</p>
      )}
    </div>
  );
}
