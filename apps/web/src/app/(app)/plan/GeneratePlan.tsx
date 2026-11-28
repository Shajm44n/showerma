"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function GeneratePlan({ hasPlan }: { hasPlan: boolean }) {
  const router = useRouter();
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("/api/plan", { request: request || undefined });
      setRequest("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={generate} className="card flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex-1">
        <span className="label">{hasPlan ? "Want changes? Tell us (optional)" : "Anything we should know? (optional)"}</span>
        <input
          className="input"
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          placeholder="e.g. quick breakfasts on weekdays, fish twice a week"
          maxLength={500}
        />
      </label>
      <button className="btn" disabled={busy}>
        {busy ? "Creating plan (can take a minute)..." : hasPlan ? "Regenerate plan" : "Create my plan"}
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
