import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { currentUserId } from "@/lib/auth";
import { safeNext } from "@/lib/nextParam";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUserId()) redirect(next);
  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your day, plan and progress.">
      <AuthForm mode="login" next={next} needsInvite={false} />
    </AuthShell>
  );
}
