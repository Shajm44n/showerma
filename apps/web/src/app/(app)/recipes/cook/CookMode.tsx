"use client";

import type { MealSlot, Recipe } from "@fiteat/core";
import { useEffect, useRef, useState } from "react";
import { send } from "@/lib/fetcher";

interface WakeLockLike {
  release(): Promise<void>;
}

/** Recipe overview, then a big-text step-by-step mode that keeps the screen on, with timers. */
export function CookMode({ recipe, slot }: { recipe: Recipe; slot: MealSlot }) {
  const [step, setStep] = useState<number | null>(null);
  const [have, setHave] = useState<Set<number>>(new Set());
  const [logged, setLogged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = recipe.perServing;

  async function cooked() {
    setError(null);
    try {
      await send("/api/meals", {
        slot,
        title: recipe.title,
        items: [{ name: recipe.title, portion: recipe.servingSize, calories: s.calories, proteinG: s.proteinG, carbsG: s.carbsG, fatG: s.fatG, fiberG: s.fiberG }],
      });
      setLogged(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (step !== null) {
    return <Steps recipe={recipe} step={step} setStep={setStep} onDone={() => setStep(null)} />;
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-1">
        <h1 className="text-2xl font-bold">{recipe.title}</h1>
        <p className="text-sm text-stone-600">
          ⏱ {recipe.timeMinutes} min · makes {recipe.servings} · 1 serving = {recipe.servingSize}
        </p>
        <p className="text-sm">
          Per serving: <b>{Math.round(s.calories)} kcal</b> · P {Math.round(s.proteinG)} g · C {Math.round(s.carbsG)} g · F {Math.round(s.fatG)} g · Fibre{" "}
          {Math.round(s.fiberG)} g
        </p>
        {recipe.equipment.length > 0 && <p className="text-xs text-stone-500">You need: {recipe.equipment.join(", ")}</p>}
      </section>

      {recipe.healthySwaps.length > 0 && (
        <section className="card space-y-1 border-brand-200 bg-brand-50">
          <h2 className="font-semibold">💚 Why this version is healthier</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {recipe.healthySwaps.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-2">
        <h2 className="font-semibold">Ingredients</h2>
        <ul className="divide-y divide-stone-100" data-testid="ingredients">
          {recipe.ingredients.map((ing, i) => (
            <li key={i}>
              <label className="flex min-h-11 items-start gap-3 py-2">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
                  checked={have.has(i)}
                  onChange={() => setHave((h) => (h.has(i) ? new Set([...h].filter((x) => x !== i)) : new Set(h).add(i)))}
                />
                <span className={have.has(i) ? "text-stone-400 line-through" : ""}>
                  <b>{ing.quantity}</b> {ing.name}
                  {ing.note && <span className="block text-xs text-stone-500">{ing.note}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {recipe.healthNotes.length > 0 && (
        <ul className="space-y-1 text-sm text-stone-700">
          {recipe.healthNotes.map((n) => (
            <li key={n}>ℹ️ {n}</li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className="btn" onClick={() => setStep(0)}>
          👩‍🍳 Start cooking
        </button>
        <button type="button" className="btn-secondary" onClick={cooked} disabled={logged}>
          {logged ? "✓ Logged 1 serving" : "I cooked it: log 1 serving"}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Steps({ recipe, step, setStep, onDone }: { recipe: Recipe; step: number; setStep: (n: number) => void; onDone: () => void }) {
  const current = recipe.steps[step]!;
  const last = step === recipe.steps.length - 1;
  const [left, setLeft] = useState<number | null>(null);
  const lock = useRef<WakeLockLike | null>(null);

  // Keep the screen on while cooking (where the browser supports it).
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLockLike> } };
    nav.wakeLock?.request("screen").then((l) => (lock.current = l)).catch(() => {});
    return () => {
      lock.current?.release().catch(() => {});
    };
  }, []);

  // Each step starts at the top so the instruction isn't hidden under the header.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    if (left === null || left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  return (
    <div className="flex min-h-[70vh] flex-col gap-4" data-testid="cook-step">
      <div className="flex items-center justify-between text-sm text-stone-500">
        <span>
          Step {step + 1} of {recipe.steps.length}
        </span>
        <button type="button" className="underline" onClick={onDone}>
          Exit
        </button>
      </div>
      <div className="h-1.5 rounded-full bg-stone-100">
        <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${((step + 1) / recipe.steps.length) * 100}%` }} />
      </div>
      <p className="flex-1 text-2xl leading-relaxed font-medium">{current.text}</p>
      {current.minutes ? (
        <button
          type="button"
          className="btn-secondary text-lg"
          onClick={() => setLeft(left && left > 0 ? null : current.minutes! * 60)}
          data-testid="timer"
        >
          {left === null
            ? `⏲ Start ${current.minutes} min timer`
            : left > 0
              ? `⏲ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} (tap to stop)`
              : "⏰ Time's up!"}
        </button>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-secondary min-h-14" disabled={step === 0} onClick={() => (setLeft(null), setStep(step - 1))}>
          ← Back
        </button>
        <button type="button" className="btn min-h-14" onClick={() => (last ? onDone() : (setLeft(null), setStep(step + 1)))}>
          {last ? "Done ✓" : "Next →"}
        </button>
      </div>
    </div>
  );
}
