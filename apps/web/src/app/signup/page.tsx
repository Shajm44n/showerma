import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { currentUserId, signupCode } from "@/lib/auth";
import { safeNext } from "@/lib/nextParam";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUserId()) redirect(next);
  return (
    <AuthShell title="Create your account" subtitle="Your meals, health data and progress stay private to your account.">
      <AuthForm mode="signup" next={next} needsInvite={Boolean(signupCode())} />
    </AuthShell>
  );
}
