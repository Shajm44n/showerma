import { redirect } from "next/navigation";
import { configured, currentAdmin, login } from "@/lib/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentAdmin()) redirect("/");
  const { error } = await searchParams;

  async function signIn(form: FormData) {
    "use server";
    const err = await login(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
    redirect(err ? `/login?error=${encodeURIComponent(err)}` : "/");
  }

  return (
    <div className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-xl font-bold">Sign in</h1>
      <p className="muted text-sm">Use your FitEat account. Only admin emails can enter.</p>
      {!configured() && <p className="text-sm" style={{ color: "var(--warn)" }}>Admin isn&apos;t set up yet: set ADMIN_EMAILS and ADMIN_SECRET.</p>}
      {error && (
        <p className="text-sm" style={{ color: "var(--bad)" }} role="alert">
          {error.slice(0, 200)}
        </p>
      )}
      <form action={signIn} className="space-y-3">
        <input className="input w-full" name="email" type="email" autoComplete="username" placeholder="Email" required />
        <input className="input w-full" name="password" type="password" autoComplete="current-password" placeholder="Password" required />
        <button className="btn w-full">Sign in</button>
      </form>
    </div>
  );
}
