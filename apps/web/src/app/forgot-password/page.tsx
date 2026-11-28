import { AuthShell } from "@/components/AuthShell";
import { ForgotForm } from "@/components/ForgotForm";

export default function ForgotPage() {
  return (
    <AuthShell title="Forgot your password?" subtitle="We'll email you a link to set a new one.">
      <ForgotForm />
    </AuthShell>
  );
}
