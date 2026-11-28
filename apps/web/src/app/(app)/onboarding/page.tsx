import { LogoutButton } from "@/components/LogoutButton";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { getProfile } from "@/lib/user";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const userId = await requireUserId();
  const [profile, user] = await Promise.all([getProfile(userId), db.user.findUnique({ where: { id: userId }, select: { email: true } })]);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{profile ? "Your profile" : "Welcome to FitEat"}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {profile
          ? "Update your details any time. Your targets and plan adjust automatically."
          : "3 quick steps so FitEat can set a safe calorie target and plan food you'll enjoy, within your budget."}
      </p>
      <OnboardingForm initial={profile} />
      {profile && (
        <section className="card mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide text-stone-500">Signed in as</div>
            <div className="truncate font-medium">{user?.email}</div>
          </div>
          <LogoutButton />
        </section>
      )}
    </div>
  );
}
