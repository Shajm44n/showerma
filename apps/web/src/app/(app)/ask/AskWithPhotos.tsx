"use client";

import { formatMoney, MealSlot, type RankedOption } from "@fiteat/core";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { CameraIcon, ImageIcon } from "@/components/Icons";
import { send } from "@/lib/fetcher";
import { shrinkImage } from "@/lib/image";

interface Result {
  slot: MealSlot;
  share: { calories: number; budget: number | null; currency: string };
  seen: string;
  pick: string;
  notes: string;
  options: RankedOption[];
}

const MAX = 4;
const SLOT_EMOJI: Record<MealSlot, string> = { breakfast: "🌅", lunch: "🍛", snack: "🍪", dinner: "🌙" };
const VERDICT: Record<RankedOption["verdict"], { label: string; cls: string }> = {
  best: { label: "Best pick", cls: "bg-emerald-500 text-white" },
  good: { label: "Good", cls: "bg-emerald-100 text-emerald-800" },
  okay: { label: "Okay", cls: "bg-amber-100 text-amber-900" },
  skip: { label: "Skip", cls: "bg-rose-100 text-rose-800" },
};
const CHIPS = ["Under ₹200", "High protein", "Something light", "I'm really hungry"];

/**
 * Show FitEat a menu, food counter, buffet or delivery-app screenshots; get each dish rated
 * for this meal (share of calories and budget, labs, allergies) and one clear pick.
 */
export function AskWithPhotos({ initialSlot, lang, slotLabels }: { initialSlot: MealSlot; lang: "en" | "ml"; slotLabels: Record<MealSlot, string> }) {
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [logged, setLogged] = useState<{ name: string; id: string } | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const ml = lang === "ml";

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);

  async function add(list: FileList | null) {
    if (!list) return;
    setError(null);
    const room = MAX - photos.length;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (list.length > room) setError(`Up to ${MAX} photos at a time.`);
    const shrunk = await Promise.all(picked.map((f) => shrinkImage(f)));
    setPhotos((p) => [...p, ...shrunk.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  async function ask() {
    setBusy(true);
    setError(null);
    setResult(null);
    setLogged(null);
    try {
      const form = new FormData();
      photos.forEach((p) => form.append("photos", p.file));
      form.set("slot", slot);
      if (question.trim()) form.set("question", question.trim());
      setResult(await send<Result>("/api/advice", form));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function logIt(o: RankedOption) {
    setError(null);
    try {
      const meal = await send<{ id: string }>("/api/meals", {
        slot: result?.slot ?? slot,
        title: o.name,
        items: [{ name: o.name, portion: "1 serving (estimated)", calories: o.calories, proteinG: o.proteinG, carbsG: 0, fatG: 0, fiberG: 0 }],
        cost: o.price ?? undefined,
      });
      setLogged({ name: o.name, id: meal.id });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const money = (n: number) => formatMoney(n, result?.share.currency ?? "INR");
  const best = result?.options.find((o) => o.verdict === "best") ?? result?.options[0];

  return (
    <div className="space-y-5">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} data-testid="ask-camera" />
      <input ref={gallery} type="file" accept="image/*" multiple className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ""))} data-testid="ask-gallery" />

      <section className="card space-y-4">
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Meal">
          {MealSlot.options.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlot(s)}
              aria-pressed={slot === s}
              className={`flex min-h-14 flex-col items-center justify-center rounded-2xl text-xs font-semibold ${slot === s ? "bg-brand-600 text-white shadow-md" : "bg-stone-100 text-stone-700"}`}
            >
              <span className="text-lg" aria-hidden>
                {SLOT_EMOJI[s]}
              </span>
              {slotLabels[s]}
            </button>
          ))}
        </div>

        {photos.length > 0 && (
          <ul className="grid grid-cols-4 gap-2" data-testid="ask-photos">
            {photos.map((p, i) => (
              <li key={p.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
                <button
                  type="button"
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-sm text-white"
                  onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        {photos.length < MAX && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-stone-300 text-sm font-semibold text-stone-700" onClick={() => camera.current?.click()}>
              <CameraIcon />
              {ml ? "ഫോട്ടോ എടുക്കുക" : "Take a photo"}
            </button>
            <button type="button" className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-stone-300 text-sm font-semibold text-stone-700" onClick={() => gallery.current?.click()}>
              <ImageIcon />
              {ml ? "ഗാലറി / സ്ക്രീൻഷോട്ട്" : "Gallery or screenshot"}
            </button>
          </div>
        )}
        <p className="text-xs text-stone-500">
          {ml
            ? "മെനു കാർഡ്, ഭക്ഷണ കൗണ്ടർ, ബുഫെ, അല്ലെങ്കിൽ Swiggy / Zomato സ്ക്രീൻഷോട്ട് (4 വരെ)."
            : "A menu card, a food counter or buffet, dishes on the table, or screenshots from Swiggy or Zomato (up to 4)."}
        </p>

        <label className="block">
          <span className="label">{ml ? "എന്തെങ്കിലും പ്രത്യേകം? (ഐച്ഛികം)" : "Anything to add? (optional)"}</span>
          <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={300} placeholder="e.g. I'm at a wedding, or I want something light" aria-label="Question" />
        </label>
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" className="chip bg-stone-100 px-3 py-1.5 text-sm text-stone-700" onClick={() => setQuestion(c)}>
              {c}
            </button>
          ))}
        </div>

        <button type="button" className="btn w-full min-h-14 text-base" onClick={ask} disabled={!photos.length || busy} data-testid="ask-go">
          {busy ? (ml ? "നോക്കുന്നു…" : "Looking at your photos…") : ml ? "എന്ത് കഴിക്കണം എന്ന് പറയൂ" : "🤔 Help me pick"}
        </button>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </section>

      {result && (
        <section className="space-y-3" data-testid="ask-result">
          <AiNotice compact />
          <p className="text-sm text-stone-600">👀 {result.seen}</p>

          <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 via-emerald-500 to-teal-400 p-5 text-white shadow-lg" data-testid="ask-pick">
            <div className="text-xs font-semibold uppercase tracking-wide text-white/80">My pick for your {result.slot}</div>
            <div className="mt-1 text-2xl font-extrabold leading-tight">{result.pick}</div>
            <p className="mt-2 text-sm text-white/90">{result.notes}</p>
            <p className="mt-2 text-xs text-white/80">
              This {result.slot}&apos;s share: ≤ {result.share.calories} kcal{result.share.budget !== null ? ` · ${money(result.share.budget)}` : ""}
            </p>
            {best && !logged && (
              <button type="button" className="mt-3 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-brand-700" onClick={() => logIt(best)} data-testid="ask-log-best">
                I&apos;ll have this: log it
              </button>
            )}
          </div>

          {logged && (
            <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-700" role="status">
              ✓ Logged “{logged.name}” for {slotLabels[result.slot].toLowerCase()}.{" "}
              <Link href={`/meals?edit=${logged.id}#history`} className="font-semibold underline">
                Adjust it
              </Link>
            </p>
          )}

          <ul className="space-y-2">
            {result.options.map((o, i) => (
              <li key={`${o.name}-${i}`} className="card space-y-1.5 !p-4" data-testid="ask-option" data-verdict={o.verdict}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold">{o.name}</div>
                    {o.source && <div className="text-xs text-stone-500">{o.source}</div>}
                  </div>
                  <span className={`chip shrink-0 px-2.5 py-1 ${VERDICT[o.verdict].cls}`}>{VERDICT[o.verdict].label}</span>
                </div>
                <div className="flex flex-wrap gap-x-3 text-sm text-stone-700">
                  <span>~{Math.round(o.calories)} kcal</span>
                  <span>P {Math.round(o.proteinG)} g</span>
                  {o.price !== null && <span>{money(o.price)}</span>}
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {!o.fitsCalories && <span className="chip bg-amber-100 text-amber-900">Too big for this meal</span>}
                  {!o.fitsBudget && <span className="chip bg-amber-100 text-amber-900">Over this meal&apos;s budget</span>}
                  {o.allergenWarnings.map((a) => (
                    <span key={a} className="chip bg-rose-100 text-rose-800">
                      ⚠️ Contains {a}?
                    </span>
                  ))}
                </div>
                <p className="text-sm">{o.why}</p>
                {o.tweak && <p className="text-sm text-brand-700">💡 {o.tweak}</p>}
                {!logged && o.verdict !== "skip" && (
                  <button type="button" className="text-sm font-semibold text-brand-700 underline" onClick={() => logIt(o)}>
                    Log this instead
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-stone-500">Calories and prices are estimates from your photos. Prices may not include delivery fees or taxes.</p>
        </section>
      )}
    </div>
  );
}
