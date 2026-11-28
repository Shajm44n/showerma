import { getProfile, getUserId } from "@/lib/user";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const profile = await getProfile(await getUserId());
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{profile ? "Your profile" : "Welcome to FitEat"}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {profile
          ? "Update your details any time. Your targets and plan adjust automatically."
          : "3 quick steps so FitEat can set a safe calorie target and plan food you'll enjoy, within your budget."}
      </p>
      <OnboardingForm initial={profile} />
    </div>
  );
}
