"use client";

import { useState } from "react";
import { send } from "@/lib/fetcher";

export function UnlockForm({ next }: { next: string }) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("/api/unlock", { passcode });
      window.location.href = next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      <input
        className="input"
        type="password"
        autoFocus
        placeholder="Passcode"
        value={passcode}
        onChange={(e) => setPasscode(e.target.value)}
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={busy || !passcode}>
        Unlock
      </button>
    </form>
  );
}
