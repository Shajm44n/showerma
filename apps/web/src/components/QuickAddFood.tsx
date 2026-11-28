"use client";

import { searchFoods, type FoodItem, type LibraryFood } from "@fiteat/core";
import { useState } from "react";
import { SearchIcon } from "./Icons";

/** Search FitEat's Kerala food library and add a dish with a serving count (no AI call). */
export function QuickAddFood({
  onAdd,
  labels,
  lang = "en",
}: {
  onAdd: (item: FoodItem, food: LibraryFood) => void;
  labels: { quickAdd: string; quickAddHint: string; servings: string };
  lang?: "en" | "ml";
}) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<LibraryFood | null>(null);
  const [servings, setServings] = useState(1);
  const results = q.trim() ? searchFoods(q, 6) : [];

  function add(food: LibraryFood, n: number) {
    onAdd(
      {
        name: lang === "ml" ? `${food.ml} (${food.name})` : food.name,
        portion: n === 1 ? food.portion : `${n} × ${food.portion}`,
        calories: Math.round(food.calories * n),
        proteinG: Math.round(food.proteinG * n * 10) / 10,
        carbsG: Math.round(food.carbsG * n * 10) / 10,
        fatG: Math.round(food.fatG * n * 10) / 10,
        fiberG: Math.round(food.fiberG * n * 10) / 10,
      },
      food,
    );
    setQ("");
    setPicked(null);
    setServings(1);
  }

  return (
    <div className="space-y-2">
      <label className="block">
        <span className="label">{labels.quickAdd}</span>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
            <SearchIcon />
          </span>
          <input
            className="input pl-11"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPicked(null);
            }}
            placeholder={labels.quickAddHint}
            aria-label={labels.quickAdd}
            data-testid="food-search"
          />
        </div>
      </label>

      {picked ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-500 bg-brand-50 p-3">
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {picked.name} <span className="text-stone-500">· {picked.ml}</span>
            </div>
            <div className="text-xs text-stone-600">
              {picked.portion} · {Math.round(picked.calories * servings)} kcal
            </div>
          </div>
          <div className="flex items-center gap-1" aria-label={labels.servings}>
            <button type="button" className="btn-secondary !px-3" onClick={() => setServings((s) => Math.max(0.5, s - 0.5))} aria-label="Fewer">
              −
            </button>
            <span className="w-10 text-center font-semibold" data-testid="servings">
              {servings}
            </span>
            <button type="button" className="btn-secondary !px-3" onClick={() => setServings((s) => Math.min(10, s + 0.5))} aria-label="More">
              +
            </button>
          </div>
          <button type="button" className="btn" onClick={() => add(picked, servings)}>
            Add
          </button>
        </div>
      ) : (
        results.length > 0 && (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {results.map((food) => (
              <li key={food.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left"
                  onClick={() => setPicked(food)}
                >
                  <span>
                    <span className="font-medium">{food.name}</span> <span className="text-stone-500">{food.ml}</span>
                    <span className="block text-xs text-stone-500">{food.portion}</span>
                  </span>
                  <span className="shrink-0 text-sm text-stone-600">{food.calories} kcal</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      {q.trim() && results.length === 0 && (
        <p className="text-xs text-stone-500">Not in the library yet. Describe it or take a photo instead.</p>
      )}
    </div>
  );
}
