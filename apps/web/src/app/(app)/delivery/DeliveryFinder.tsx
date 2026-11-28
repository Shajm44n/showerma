"use client";

import { formatMoney, MealSlot, type BudgetStatus, type RankedSuggestion } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { send } from "@/lib/fetcher";

interface Result {
  suggestions: RankedSuggestion[];
  notes: string;
  budget: BudgetStatus;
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
        <p className="text-xs text-stone-500">
          Not using Swiggy? Your weekly plan shows where to buy each meal and what it costs to cook or eat out.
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
      await send("/api/meals", {
        slot,
        title: `${s.dishes.map((d) => (d.quantity > 1 ? `${d.quantity}× ${d.name}` : d.name)).join(", ")} (${s.restaurant})`,
        items: [
          {
            name: s.dishes.map((d) => d.name).join(", "),
            portion: "as ordered",
            calories: s.estimatedCalories,
            proteinG: s.estimatedProteinG,
            carbsG: s.estimatedCarbsG,
            fatG: s.estimatedFatG,
          },
        ],
        cost: s.totalPrice,
      });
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

  const money = (n: number) => formatMoney(n, result?.budget.currency ?? "INR");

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
          {result.notes && <p className="text-sm text-stone-600">{result.notes}</p>}
          {result.suggestions.length === 0 && <p className="text-sm text-stone-600">No suitable meals found. Try another craving.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {result.suggestions.map((s, i) => (
              <section key={i} className="card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{s.restaurant}</h3>
                    <p className="text-sm text-stone-500">
                      📍 {s.area ?? "Location shown in the Swiggy app"}
                      {s.deliveryTimeMin != null && ` · ${Math.round(s.deliveryTimeMin)} min`}
                      {s.rating != null && ` · ★ ${s.rating}`}
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-semibold">{money(s.totalPrice)}</span>
                </div>
                <ul className="text-sm">
                  {s.dishes.map((d, j) => (
                    <li key={j} className="flex justify-between">
                      <span>
                        {d.quantity > 1 ? `${d.quantity}× ` : ""}
                        {d.name}
                      </span>
                      <span className="text-stone-500">{money(d.price * d.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-stone-600">
                  ~{Math.round(s.estimatedCalories)} kcal · P {Math.round(s.estimatedProteinG)} g · C {Math.round(s.estimatedCarbsG)} g · F{" "}
                  {Math.round(s.estimatedFatG)} g
                </p>
                <div className="flex flex-wrap gap-1 text-xs">
                  <Badge ok={s.withinBudget} yes="Within budget" no="Over budget" />
                  <Badge ok={s.withinCalories} yes="Fits calories" no="Over calories" />
                  {s.allergenWarnings.map((a) => (
                    <span key={a} className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">
                      May contain {a}
                    </span>
                  ))}
                </div>
                <p className="text-sm">{s.why}</p>
                {s.cautions && <p className="text-xs text-stone-500">Tip: {s.cautions}</p>}
                <button className="btn-secondary w-full sm:w-auto" onClick={() => logIt(s)}>
                  I ordered this, log it
                </button>
              </section>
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

function Badge({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 ${ok ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-800"}`}>
      {ok ? yes : no}
    </span>
  );
}
