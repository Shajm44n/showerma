"use client";

import Link from "next/link";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function AuthForm({ mode, next, needsInvite }: { mode: "login" | "signup"; next: string; needsInvite: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await send<{ hasProfile: boolean }>(`/api/auth/${mode}`, {
        email,
        password,
        ...(mode === "signup" && needsInvite ? { inviteCode } : {}),
      });
      // Full navigation so every server component re-renders with the new session.
      window.location.href = res.hasProfile ? next : "/onboarding";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const isSignup = mode === "signup";
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="label">Email</span>
        <input className="input" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <div className="relative">
          <input
            className="input pr-16"
            type={showPw ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" className="absolute inset-y-0 right-0 px-3 text-sm text-brand-700" onClick={() => setShowPw((v) => !v)}>
            {showPw ? "Hide" : "Show"}
          </button>
        </div>
        {isSignup && <span className="mt-1 block text-xs text-stone-500">At least 8 characters.</span>}
      </label>
      {isSignup && needsInvite && (
        <label className="block">
          <span className="label">Invite code</span>
          <input className="input" required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} autoComplete="off" />
          <span className="mt-1 block text-xs text-stone-500">This test version is invite-only.</span>
        </label>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={busy}>
        {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
      </button>
      <p className="text-center text-sm text-stone-600">
        {isSignup ? "Already have an account? " : "New to FitEat? "}
        <Link className="font-medium text-brand-700 underline" href={`/${isSignup ? "login" : "signup"}${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}>
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
