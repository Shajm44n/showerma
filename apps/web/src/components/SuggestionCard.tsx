"use client";

import { formatMoney, type RankedSuggestion } from "@fiteat/core";

export function SuggestionCard({
  s,
  currency,
  onLog,
  source,
}: {
  s: RankedSuggestion;
  currency: string;
  onLog: (s: RankedSuggestion) => void;
  source?: string;
}) {
  const money = (n: number) => formatMoney(n, currency);
  return (
    <section className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{s.restaurant}</h3>
          <p className="text-sm text-stone-500">
            📍 {s.area ?? "Location shown in the delivery app"}
            {s.deliveryTimeMin != null && ` · ${Math.round(s.deliveryTimeMin)} min`}
            {s.rating != null && ` · ★ ${s.rating}`}
            {source && ` · via ${source[0]!.toUpperCase()}${source.slice(1)}`}
          </p>
        </div>
        <span className="shrink-0 text-lg font-semibold">{money(s.totalPrice)}</span>
      </div>
      <ul className="text-sm">
        {s.dishes.map((d, j) => (
          <li key={j} className="flex justify-between gap-2">
            <span>
              {d.quantity > 1 ? `${d.quantity}× ` : ""}
              {d.name}
            </span>
            <span className="shrink-0 text-stone-500">{money(d.price * d.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-stone-600">
        ~{Math.round(s.estimatedCalories)} kcal · P {Math.round(s.estimatedProteinG)} g · C {Math.round(s.estimatedCarbsG)} g · F{" "}
        {Math.round(s.estimatedFatG)} g
      </p>
      <div className="flex flex-wrap gap-1">
        <Badge ok={s.withinBudget} yes="Within meal budget" no="Over meal budget" />
        <Badge ok={s.withinCalories} yes="Fits this meal" no="Too big for this meal" />
        {s.allergenWarnings.map((a) => (
          <span key={a} className="chip bg-red-100 text-red-700">
            May contain {a}
          </span>
        ))}
      </div>
      <p className="text-sm">{s.why}</p>
      {s.cautions && <p className="text-xs text-stone-500">Tip: {s.cautions}</p>}
      <button className="btn-secondary w-full sm:w-auto" onClick={() => onLog(s)}>
        I ordered this, log it
      </button>
    </section>
  );
}

function Badge({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return <span className={`chip ${ok ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-800"}`}>{ok ? yes : no}</span>;
}
