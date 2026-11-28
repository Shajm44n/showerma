"use client";

import { formatMoney, MealSlot, type BudgetStatus, type RankedSuggestion, type SlotAllowance } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { SuggestionCard } from "@/components/SuggestionCard";
import { logSuggestion } from "@/lib/logSuggestion";
import { send } from "@/lib/fetcher";

interface Result {
  suggestions: RankedSuggestion[];
  notes: string;
  budget: BudgetStatus;
  allowance?: SlotAllowance;
}

function defaultSlot(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}

export function DeliveryFinder(props: {
  provider: string;
  providerName: string;
  connected: boolean;
  initialSlot?: string;
  initialCraving?: string;
}) {
  const router = useRouter();
  const [slot, setSlot] = useState<MealSlot>(() => {
    const parsed = MealSlot.safeParse(props.initialSlot);
    return parsed.success ? parsed.data : defaultSlot();
  });
  const [craving, setCraving] = useState(props.initialCraving?.slice(0, 200) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [logged, setLogged] = useState<string | null>(null);

  if (!props.connected) {
    return (
      <div className="card space-y-3">
        <h2 className="font-semibold">Connect {props.providerName}</h2>
        <p className="text-sm text-stone-600">
          You&apos;ll sign in on Swiggy with your phone number and OTP. FitEat stores a login token so it can search for
          you, and never places orders.
        </p>
        <a href={`/api/delivery/${props.provider}/connect`} className="btn w-full sm:w-auto">
          Connect {props.providerName}
        </a>
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Heads-up: Swiggy must approve FitEat&apos;s web address before this button works. Until then Swiggy shows
          &ldquo;isn&apos;t whitelisted yet&rdquo;. Use <a href="/connect" className="font-medium underline">Claude + Swiggy/Zomato</a> instead. It
          works today and sends picks back here.
        </p>
        <p className="text-xs text-stone-500">
          Not ordering in? Your weekly plan shows where to buy each meal and what it costs to cook or eat out.
        </p>
      </div>
    );
  }

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    setLogged(null);
    try {
      setResult(await send<Result>("/api/delivery/suggest", { provider: props.provider, slot, craving: craving || undefined }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function logIt(s: RankedSuggestion) {
    setError(null);
    try {
      await logSuggestion(s, slot);
      setLogged(s.restaurant);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function disconnect() {
    await send(`/api/delivery/${props.provider}/disconnect`, {});
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={find} className="card flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="sm:w-36">
          <span className="label">Meal</span>
          <select className="input" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
            {MealSlot.options.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1">
          <span className="label">In the mood for (optional)</span>
          <input
            className="input"
            value={craving}
            onChange={(e) => setCraving(e.target.value)}
            placeholder="e.g. South Indian, something light, biryani"
            maxLength={200}
          />
        </label>
        <button className="btn w-full sm:w-auto" disabled={busy}>
          {busy ? "Searching Swiggy (can take a minute)…" : "Find meals"}
        </button>
      </form>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {logged && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Logged your order from {logged}.</p>}

      {result && (
        <div className="space-y-3">
          <AiNotice />
          {result.allowance && (
            <p className="rounded-xl bg-stone-50 p-3 text-sm" data-testid="meal-allowance">
              For this {result.allowance.slot}: up to <b>{result.allowance.calories} kcal</b>
              {result.allowance.budget !== null && (
                <>
                  {" "}
                  and <b>{formatMoney(result.allowance.budget, result.budget.currency)}</b>
                </>
              )}
              . The rest of today is kept for your other meals.
            </p>
          )}
          {result.notes && <p className="text-sm text-stone-600">{result.notes}</p>}
          {result.suggestions.length === 0 && <p className="text-sm text-stone-600">No suitable meals found. Try another craving.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {result.suggestions.map((s, i) => (
              <SuggestionCard key={i} s={s} currency={result.budget.currency} onLog={logIt} source="swiggy" />
            ))}
          </div>
          <p className="text-xs text-stone-500">
            Prices are from the Swiggy menu at the time of search (total includes estimated fees). Nutrition is an AI estimate.
            Check the Swiggy app before ordering.
          </p>
        </div>
      )}

      <button className="text-xs text-stone-500 underline" onClick={disconnect}>
        Disconnect {props.providerName}
      </button>
    </div>
  );
}
