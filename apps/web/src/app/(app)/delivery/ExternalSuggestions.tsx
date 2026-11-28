"use client";

import type { MealSlot, RankedSuggestion } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SuggestionCard } from "@/components/SuggestionCard";
import { logSuggestion } from "@/lib/logSuggestion";

export interface ExternalBatch {
  id: string;
  source: string;
  slot: MealSlot | null;
  createdAt: string;
  notes: string;
  suggestions: RankedSuggestion[];
}

/** Suggestions the user's own AI assistant (e.g. Claude with Zomato) sent to FitEat. */
export function ExternalSuggestions({ batches, currency, defaultSlot }: { batches: ExternalBatch[]; currency: string; defaultSlot: MealSlot }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);

  async function log(s: RankedSuggestion, slot: MealSlot | null) {
    try {
      await logSuggestion(s, slot ?? defaultSlot);
      setMsg(`Logged your order from ${s.restaurant}.`);
      router.refresh();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      {msg && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{msg}</p>}
      {batches.map((b) => (
        <div key={b.id} className="space-y-3">
          <p className="text-sm text-stone-600">
            Sent {new Date(b.createdAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}
            {b.slot ? ` for ${b.slot}` : ""} · from {b.source[0]!.toUpperCase() + b.source.slice(1)}
            {b.notes ? ` · ${b.notes}` : ""}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {b.suggestions.map((s, i) => (
              <SuggestionCard key={i} s={s} currency={currency} source={b.source} onLog={(x) => log(x, b.slot)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
