"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function WeightForm() {
  const router = useRouter();
  const [weight, setWeight] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("/api/weights", { weightKg: Number(weight) });
      setWeight("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <label className="flex-1">
        <span className="label">Today&apos;s weight (kg)</span>
        <input className="input" type="number" inputMode="decimal" step="0.1" required value={weight} onChange={(e) => setWeight(e.target.value)} />
      </label>
      <button className="btn" disabled={busy}>
        Log
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
