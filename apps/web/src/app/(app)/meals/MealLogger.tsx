"use client";

import { allowanceFor, formatMoney, MealSlot, sumNutrients, type FoodItem, type MealEstimate, type SlotAllowance } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { CameraIcon, ImageIcon, MicIcon, PencilIcon } from "@/components/Icons";
import { QuickAddFood } from "@/components/QuickAddFood";
import { VoiceInput } from "@/components/VoiceInput";
import { VoiceSheet, type VoiceResult } from "@/components/VoiceSheet";
import { send } from "@/lib/fetcher";
import type { MsgKey } from "@/lib/i18n";

function defaultSlot(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}

type Step = "choose" | "details" | "review";

export function MealLogger({
  initialSlot,
  labels,
  lang = "en",
  allowances = [],
  currency = "INR",
  voice = false,
}: {
  initialSlot?: string;
  labels: Record<MsgKey, string>;
  lang?: "en" | "ml";
  allowances?: SlotAllowance[];
  currency?: string;
  /** Open the voice sheet straight away (from the Today shortcut). */
  voice?: boolean;
}) {
  const L = labels;
  const SLOT_LABEL: Record<MealSlot, string> = {
    breakfast: L["slot.breakfast"],
    lunch: L["slot.lunch"],
    snack: L["slot.snack"],
    dinner: L["slot.dinner"],
  };
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("choose");
  const [slot, setSlot] = useState<MealSlot>(() => {
    const parsed = MealSlot.safeParse(initialSlot);
    return parsed.success ? parsed.data : defaultSlot();
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [cost, setCost] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(voice);

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setSaved(null);
    setStep("details");
  }

  /** Quick add from the Kerala food library: no AI call, straight to review. */
  function addLibraryItem(item: FoodItem) {
    setSaved(null);
    setError(null);
    setEstimate((est) =>
      est
        ? { ...est, title: `${est.title}, ${item.name}`, items: [...est.items, item] }
        : { title: item.name, items: [item], confidence: "high", notes: "From FitEat's Kerala food library (approximate values for a typical home portion)." },
    );
    setStep("review");
  }

  function describeOnly() {
    setPhoto(null);
    setPreview(null);
    setSaved(null);
    setStep("details");
  }

  function reset() {
    setStep("choose");
    setPhoto(null);
    setPreview(null);
    setHint("");
    setEstimate(null);
    setPhotoPath(null);
    setCost("");
    setError(null);
  }

  async function analyse(spoken?: string) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      const text = spoken ?? hint;
      if (photo && spoken === undefined) form.set("photo", photo);
      if (text.trim()) form.set("hint", text.trim());
      const res = await send<{ estimate: MealEstimate; photoPath: string | null }>("/api/meals/estimate", form);
      setEstimate(res.estimate);
      setPhotoPath(res.photoPath);
      setStep("review");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Voice: set the meal and price heard, then estimate straight away. */
  async function fromVoice(r: VoiceResult) {
    setPhoto(null);
    setPreview(null);
    setSaved(null);
    if (r.slot) setSlot(r.slot);
    if (r.cost) setCost(String(r.cost));
    setHint(r.text);
    setStep("details");
    await analyse(r.text);
    setVoiceOpen(false);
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
      const title = estimate.title;
      reset();
      setSaved(title);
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
      {/* Hidden file inputs: one opens the camera, the other the photo library. */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} data-testid="camera-input" />
      <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} data-testid="gallery-input" />

      {saved && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">✓ Logged “{saved}”.</p>}

      <div>
        <span className="label">{L["log.whichMeal"]}</span>
        <div className="grid grid-cols-4 gap-2">
          {MealSlot.options.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlot(s)}
              aria-pressed={slot === s}
              className={`min-h-11 rounded-xl border text-sm ${slot === s ? "border-brand-600 bg-brand-50 font-semibold text-brand-700" : "border-stone-300 bg-white text-stone-700"}`}
            >
              {SLOT_LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      <VoiceSheet open={voiceOpen} onClose={() => setVoiceOpen(false)} onDone={fromVoice} lang={lang} slotLabels={SLOT_LABEL} busy={busy} />

      {step === "choose" && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            data-testid="voice-open"
            className="flex min-h-20 w-full items-center gap-4 rounded-2xl bg-brand-600 p-4 text-left text-white shadow-md transition active:scale-[0.98]"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/20">
              <span className="scale-150">
                <MicIcon />
              </span>
            </span>
            <span>
              <span className="block text-lg font-semibold">{lang === "ml" ? "പറഞ്ഞ് ചേർക്കുക" : "Say it"}</span>
              <span className="block text-sm text-white/85">{lang === "ml" ? "എന്ത് കഴിച്ചു എന്ന് മലയാളത്തിലോ ഇംഗ്ലീഷിലോ പറയൂ" : "Tell me what you ate, in Malayalam or English"}</span>
            </span>
          </button>
          <QuickAddFood
            lang={lang}
            labels={{ quickAdd: L["log.quickAdd"], quickAddHint: L["log.quickAddHint"], servings: L["log.servings"] }}
            onAdd={(item) => addLibraryItem(item)}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <BigChoice icon={<CameraIcon />} title={L["log.takePhoto"]} sub={L["log.useCamera"]} onClick={() => cameraInput.current?.click()} />
            <BigChoice icon={<ImageIcon />} title={L["log.fromGallery"]} sub={L["log.pickPhoto"]} onClick={() => galleryInput.current?.click()} />
            <BigChoice icon={<PencilIcon />} title={L["log.describe"]} sub={L["log.noPhoto"]} onClick={describeOnly} />
          </div>
        </div>
      )}

      {step === "details" && (
        <div className="space-y-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Your meal" className="max-h-64 w-full rounded-2xl object-cover" />
          ) : null}
          <label className="block">
            <span className="label">{photo ? "What is it? (optional, improves the estimate)" : L["log.whatDidYouEat"]}</span>
            <textarea
              className="input min-h-20"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="e.g. 2 chapati, dal, bhindi fry, a small bowl of curd"
              maxLength={300}
              autoFocus={!photo}
            />
          </label>
          <VoiceInput
            defaultLang={lang}
            labels={{ speak: L["log.speak"], listening: L["log.listening"] }}
            onText={(text) => setHint((h) => (h.trim() ? `${h.trim()}, ${text}` : text))}
          />
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" onClick={() => analyse()} disabled={busy || (!photo && !hint.trim())}>
              {busy ? "Estimating…" : L["log.estimate"]}
            </button>
            <button type="button" className="btn-secondary" onClick={reset} disabled={busy}>
              {L["log.back"]}
            </button>
          </div>
        </div>
      )}

      {step === "review" && estimate && totals && (
        <div className="space-y-3">
          <AiNotice compact />
          <label className="block">
            <span className="label">Meal name</span>
            <input className="input" value={estimate.title} onChange={(e) => setEstimate({ ...estimate, title: e.target.value })} />
          </label>
          <p className="text-xs text-stone-500">
            Confidence: {estimate.confidence}. {estimate.notes}
          </p>
          <ul className="space-y-2">
            {estimate.items.map((it, i) => (
              <li key={i} className="rounded-xl border border-stone-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{it.name}</div>
                  <button
                    type="button"
                    aria-label={`Remove ${it.name}`}
                    className="-m-2 p-2 text-red-600"
                    onClick={() => setEstimate({ ...estimate, items: estimate.items.filter((_, j) => j !== i) })}
                  >
                    ✕
                  </button>
                </div>
                <input className="input mt-2" value={it.portion} onChange={(e) => updateItem(i, { portion: e.target.value })} aria-label="Portion" />
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {(
                    [
                      ["calories", "kcal"],
                      ["proteinG", "Protein g"],
                      ["carbsG", "Carbs g"],
                      ["fatG", "Fat g"],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k} className="text-xs text-stone-500">
                      {label}
                      <input
                        className="input mt-0.5 px-2 text-center"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={Math.round(it[k])}
                        onChange={(e) => updateItem(i, { [k]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <QuickAddFood
            lang={lang}
            labels={{ quickAdd: "Add another dish", quickAddHint: L["log.quickAddHint"], servings: L["log.servings"] }}
            onAdd={(item) => addLibraryItem(item)}
          />
          <div className="rounded-xl bg-stone-100 p-3 text-sm font-medium">
            Total: {Math.round(totals.calories)} kcal · P {Math.round(totals.proteinG)} g · C {Math.round(totals.carbsG)} g · F {Math.round(totals.fatG)} g
          </div>
          {allowances.length > 0 && <MealShare a={allowanceFor(allowances, slot)} kcal={totals.calories} cost={cost ? Number(cost) : null} label={SLOT_LABEL[slot]} currency={currency} />}
          <label className="block">
            <span className="label">What did it cost? (optional, counts toward today&apos;s budget)</span>
            <input className="input" type="number" inputMode="decimal" min={0} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" />
          </label>
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" onClick={log} disabled={busy || estimate.items.length === 0}>
              {L["log.logMeal"]}
            </button>
            <button type="button" className="btn-secondary" onClick={reset} disabled={busy}>
              {L["log.cancel"]}
            </button>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function BigChoice({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-500 active:scale-[0.98]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">{icon}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-stone-500">{sub}</span>
      </span>
    </button>
  );
}

/** How this meal compares with its share of the day. */
function MealShare({ a, kcal, cost, label, currency }: { a: SlotAllowance; kcal: number; cost: number | null; label: string; currency: string }) {
  const kcalRoom = a.calories;
  const overKcal = kcal > kcalRoom * 1.1;
  const overBudget = cost !== null && a.budget !== null && cost > a.budget;
  return (
    <p className={`rounded-xl p-3 text-sm ${overKcal || overBudget ? "bg-amber-50 text-amber-900" : "bg-brand-50 text-brand-700"}`} data-testid="meal-share">
      {label} share{a.logged ? " left" : ""}: up to {kcalRoom} kcal{a.budget !== null ? ` · ${formatMoney(a.budget, currency)}` : ""}.{" "}
      {overKcal || overBudget
        ? "This is more than this meal's share, so your next meals will be smaller. That's fine once in a while."
        : "Nicely within this meal's share."}
    </p>
  );
}
