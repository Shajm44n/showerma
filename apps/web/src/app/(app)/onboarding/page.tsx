import Link from "next/link";
import { AnalyticsToggle } from "@/components/AnalyticsToggle";
import { DeleteAccount } from "@/components/DeleteAccount";
import { LogoutButton } from "@/components/LogoutButton";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { getProfile } from "@/lib/user";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const userId = await requireUserId();
  const [profile, user] = await Promise.all([getProfile(userId), db.user.findUnique({ where: { id: userId }, select: { email: true, analyticsOptOut: true } })]);
  const analyticsOptOut = user?.analyticsOptOut ?? false;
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
      {profile && (
        <nav className="card mt-4 grid gap-2 sm:grid-cols-3" aria-label="More">
          <Link href="/groups" className="btn-secondary">
            Group challenges
          </Link>
          <Link href="/report" className="btn-secondary">
            Share with my doctor
          </Link>
          <Link href="/connect" className="btn-secondary">
            Connect Claude / AI
          </Link>
        </nav>
      )}
      {profile && (
        <section className="card mt-4 space-y-3">
          <h2 className="font-semibold">Your data</h2>
          <div className="flex flex-wrap gap-2">
            <a href="/api/account/export" className="btn-secondary">
              Download my data
            </a>
            <a href="/privacy" className="btn-secondary">
              Privacy notice
            </a>
          </div>
          <AnalyticsToggle initial={!analyticsOptOut} />
          <details>
            <summary className="cursor-pointer text-sm text-red-700">Delete my account</summary>
            <div className="mt-3">
              <DeleteAccount />
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
