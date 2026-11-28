import { getProfile, getUserId } from "@/lib/user";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const profile = await getProfile(await getUserId());
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{profile ? "Your profile" : "Let's get to know you"}</h1>
      <p className="mt-1 text-sm text-stone-600">
        This lets FitEat set a safe calorie target and plan food you&apos;ll actually enjoy.
      </p>
      <OnboardingForm initial={profile} />
    </div>
  );
}
