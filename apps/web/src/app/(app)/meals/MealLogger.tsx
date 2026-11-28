"use client";

import { MealSlot, sumNutrients, type FoodItem, type MealEstimate } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

function defaultSlot(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}

export function MealLogger() {
  const router = useRouter();
  const [slot, setSlot] = useState<MealSlot>(defaultSlot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cost, setCost] = useState("");

  async function analyse(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await send<{ estimate: MealEstimate; photoPath: string }>("/api/meals/estimate", new FormData(e.currentTarget));
      setEstimate(res.estimate);
      setPhotoPath(res.photoPath);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function updateItem(i: number, patch: Partial<FoodItem>) {
    setEstimate((est) => est && { ...est, items: est.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  }

  async function log() {
    if (!estimate) return;
    setBusy(true);
    setError(null);
    try {
      await send("/api/meals", {
        slot,
        title: estimate.title,
        items: estimate.items,
        photoPath: photoPath ?? undefined,
        cost: cost ? Number(cost) : undefined,
      });
      setCost("");
      setEstimate(null);
      setPhotoPath(null);
      setPreview(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const totals = estimate ? sumNutrients(estimate.items) : null;

  return (
    <div className="space-y-4">
      {!estimate && (
        <form onSubmit={analyse} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label>
            <span className="label">Photo</span>
            <input
              name="photo"
              type="file"
              accept="image/*"
              capture="environment"
              required
              className="text-sm"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </label>
          <label>
            <span className="label">What is it? (optional)</span>
            <input name="hint" className="input" placeholder="e.g. 2 chapati, dal, bhindi" maxLength={200} />
          </label>
          <button className="btn" disabled={busy}>
            {busy ? "Analysing..." : "Analyse"}
          </button>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Meal preview" className="h-32 w-32 rounded-xl object-cover" />
          )}
        </form>
      )}

      {estimate && totals && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex-1">
              <span className="label">Meal</span>
              <input className="input" value={estimate.title} onChange={(e) => setEstimate({ ...estimate, title: e.target.value })} />
            </label>
            <label className="w-28">
              <span className="label">Cost (optional)</span>
              <input className="input" type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" />
            </label>
            <label>
              <span className="label">Slot</span>
              <select className="input" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
                {MealSlot.options.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs text-stone-500">
            Confidence: {estimate.confidence}. {estimate.notes}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-stone-500">
                <tr>
                  <th className="pr-2">Item</th>
                  <th className="pr-2">Portion</th>
                  <th className="pr-2">kcal</th>
                  <th className="pr-2">P</th>
                  <th className="pr-2">C</th>
                  <th className="pr-2">F</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {estimate.items.map((it, i) => (
                  <tr key={i} className="border-t border-stone-100">
                    <td className="py-1 pr-2">{it.name}</td>
                    <td className="py-1 pr-2">
                      <input className="input" value={it.portion} onChange={(e) => updateItem(i, { portion: e.target.value })} />
                    </td>
                    {(["calories", "proteinG", "carbsG", "fatG"] as const).map((k) => (
                      <td key={k} className="py-1 pr-2">
                        <input
                          className="input w-20"
                          type="number"
                          min={0}
                          value={Math.round(it[k])}
                          onChange={(e) => updateItem(i, { [k]: Number(e.target.value) })}
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="text-red-600"
                        onClick={() => setEstimate({ ...estimate, items: estimate.items.filter((_, j) => j !== i) })}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm font-medium">
            Total: {Math.round(totals.calories)} kcal · P {Math.round(totals.proteinG)} g · C {Math.round(totals.carbsG)} g · F{" "}
            {Math.round(totals.fatG)} g
          </p>
          <div className="flex gap-2">
            <button className="btn" onClick={log} disabled={busy || estimate.items.length === 0}>
              Log meal
            </button>
            <button className="btn-secondary" onClick={() => setEstimate(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
