import { AuthShell } from "@/components/AuthShell";
import { ResetForm } from "@/components/ForgotForm";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Set a new password" subtitle="You'll be logged out on your other devices.">
      {token ? <ResetForm token={token} /> : <p className="text-sm">This link is incomplete. Ask for a new one.</p>}
    </AuthShell>
  );
}
