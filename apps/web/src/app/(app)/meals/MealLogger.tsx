"use client";

import { addDaysTo, dayIn, MealSlot, type FoodItem, type MealEstimate, type SlotAllowance, ALL_SLOTS } from "@fiteat/core";
import { MealEditor } from "@/components/MealEditor";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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
  timeZone = "Asia/Kolkata",
  initialDay,
}: {
  initialSlot?: string;
  labels: Record<MsgKey, string>;
  lang?: "en" | "ml";
  allowances?: SlotAllowance[];
  currency?: string;
  /** Open the voice sheet straight away (from the Today shortcut). */
  voice?: boolean;
  timeZone?: string;
  /** Log for this day (YYYY-MM-DD), e.g. from the calendar. */
  initialDay?: string;
}) {
  const L = labels;
  const SLOT_LABEL: Record<MealSlot, string> = {
    breakfast: L["slot.breakfast"],
    lunch: L["slot.lunch"],
    snack: L["slot.snack"],
    mid_morning: L["slot.mid_morning"],
    late_night: L["slot.late_night"],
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
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [savedFor, setSavedFor] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(voice);
  const [editorKey, setEditorKey] = useState(0);
  const [day, setDay] = useState<string | undefined>(initialDay);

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
    setEditorKey((k) => k + 1);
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
      setEditorKey((k) => k + 1);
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
    if (r.when === "yesterday") setDay(addDaysTo(dayIn(new Date(), timeZone), -1));
    if (r.cost) setCost(String(r.cost));
    setHint(r.text);
    setStep("details");
    await analyse(r.text);
    setVoiceOpen(false);
  }


  return (
    <div className="space-y-4">
      {/* Hidden file inputs: one opens the camera, the other the photo library. */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} data-testid="camera-input" />
      <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} data-testid="gallery-input" />

      {saved && (
        <p className="rounded-2xl bg-brand-50 p-3 text-sm text-brand-700" role="status">
          Logged “{saved}”{savedFor && <b> for {savedFor}</b>}. You can edit it any time below.
          {savedNote && <span className="mt-1 block text-xs text-stone-600">{savedNote}</span>}
        </p>
      )}

      <div className={step === "review" ? "hidden" : ""}>
        <span className="label">{L["log.whichMeal"]}</span>
        <div className="grid grid-cols-3 gap-2">
          {ALL_SLOTS.map((s) => (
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
          <Link href={"/ask?slot=" + slot} className="flex items-center gap-2 rounded-2xl bg-orange-50 p-3 text-sm font-semibold text-orange-900" data-testid="log-ask">
            {lang === "ml" ? "എന്ത് കഴിക്കണം എന്ന് സംശയമുണ്ടോ? മെനുവിന്റെ ഫോട്ടോ കാണിക്കൂ" : "Can't decide? Show me the menu or a screenshot"} ›
          </Link>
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

      {step === "review" && estimate && (
        <MealEditor
          key={editorKey}
          mode="new"
          initial={{
            title: estimate.title,
            slot,
            items: estimate.items,
            cost: cost ? Number(cost) : null,
            photoPath,
            photoPreview: preview,
            photoFile: photoPath ? null : photo,
            confidence: estimate.confidence,
            notes: estimate.notes,
            day,
          }}
          timeZone={timeZone}
          slotLabels={SLOT_LABEL}
          lang={lang}
          allowances={allowances}
          currency={currency}
          onSaved={(title, info) => {
            reset();
            setSaved(title);
            setSavedFor(
              info?.day && info.day !== dayIn(new Date(), timeZone)
                ? new Date(`${info.day}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
                : null,
            );
            setDay(initialDay);
            setSavedNote(info?.photoNotStored ? "We used your photo to work out the calories. Photos aren't kept yet." : null);
            router.refresh();
          }}
          onCancel={reset}
        />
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

