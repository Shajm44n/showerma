"use client";

import { parseSpokenMeal, type MealSlot } from "@fiteat/core";
import { useEffect, useState } from "react";
import { useSpeechRecognition, type SpeechLang } from "@/lib/speech";
import { MicIcon } from "./Icons";

export interface VoiceResult {
  text: string;
  slot: MealSlot | null;
  cost: number | null;
  when: "yesterday" | null;
}

/**
 * Full-screen-on-phone sheet for logging a meal by voice: one big mic button, live words as
 * you speak, then an editable transcript with the meal and price picked up automatically.
 * Where the browser can't recognise speech, it falls back to the keyboard's own dictation.
 */
export function VoiceSheet({
  open,
  onClose,
  onDone,
  lang: initialLang,
  slotLabels,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (r: VoiceResult) => void;
  lang: SpeechLang;
  slotLabels: Record<MealSlot, string>;
  busy?: boolean;
}) {
  const speech = useSpeechRecognition();
  const [lang, setLang] = useState<SpeechLang>(initialLang);
  const [text, setText] = useState("");
  const parsed = parseSpokenMeal(text);
  const ml = lang === "ml";

  // Close on Escape; stop listening when the sheet closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const { cancel } = speech;
  useEffect(() => {
    if (!open) cancel();
  }, [open, cancel]);

  if (!open) return null;

  function listen() {
    if (speech.listening) return speech.stop();
    speech.start(lang, (heard) => setText((t) => (t.trim() ? `${t.trim()}, ${heard}` : heard)));
  }

  const live = speech.listening ? [speech.finalText, speech.interim].filter(Boolean).join(" ") : "";

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Log a meal by voice">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{ml ? "എന്ത് കഴിച്ചു? പറയൂ" : "Tell me what you ate"}</h2>
          <button type="button" onClick={onClose} className="-m-2 p-2 text-2xl leading-none text-stone-500" aria-label="Close">
            ×
          </button>
        </div>

        <div className="mb-4 flex justify-center">
          <div className="flex overflow-hidden rounded-xl border border-stone-300 text-sm" role="group" aria-label="Language">
            {(["ml", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                disabled={speech.listening}
                className={`min-h-10 px-4 ${lang === l ? "bg-brand-600 text-white" : "bg-white text-stone-700"}`}
              >
                {l === "ml" ? "മലയാളം" : "English"}
              </button>
            ))}
          </div>
        </div>

        {speech.supported ? (
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={listen}
              aria-pressed={speech.listening}
              aria-label={speech.listening ? "Stop listening" : "Start speaking"}
              data-testid="voice-mic"
              className={`relative flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 ${
                speech.listening ? "bg-red-500" : "bg-brand-600"
              }`}
            >
              {speech.listening && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60" aria-hidden />}
              <span className="relative scale-[2]">
                <MicIcon />
              </span>
            </button>
            <p className="text-sm font-medium text-stone-700" aria-live="polite">
              {speech.listening ? (ml ? "കേൾക്കുന്നു… നിർത്താൻ ടാപ്പ് ചെയ്യുക" : "Listening… tap to stop") : text ? (ml ? "കൂടുതൽ പറയാൻ ടാപ്പ് ചെയ്യുക" : "Tap to add more") : ml ? "സംസാരിക്കാൻ ടാപ്പ് ചെയ്യുക" : "Tap and speak"}
            </p>
            {live && (
              <p className="min-h-6 text-center text-lg" data-testid="voice-live">
                {speech.finalText} <span className="text-stone-400">{speech.interim}</span>
              </p>
            )}
            {speech.error && <p className="text-center text-sm text-red-700">{speech.error}</p>}
          </div>
        ) : (
          <p className="rounded-xl bg-stone-50 p-3 text-sm text-stone-600" data-testid="voice-fallback">
            🎤 {ml ? "കീബോർഡിലെ മൈക്ക് ബട്ടൺ ടാപ്പ് ചെയ്ത് പറയൂ." : "Tap the mic on your keyboard and speak. Your phone types it for you."}
          </p>
        )}

        {!text && !speech.listening && (
          <p className="mt-4 text-center text-sm text-stone-500">
            {ml ? "ഉദാ: “രാവിലെ രണ്ട് പുട്ടും കടലക്കറിയും, 60 രൂപ”" : "e.g. “Two puttu and kadala curry for breakfast, 60 rupees”"}
          </p>
        )}

        {(text || !speech.supported) && (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="label">{ml ? "ഇത് ശരിയാണോ? തിരുത്താം" : "Check and edit"}</span>
              <textarea
                className="input min-h-24 text-base"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                autoFocus={!speech.supported}
                data-testid="voice-text"
                placeholder={ml ? "എന്ത് കഴിച്ചു?" : "What did you eat?"}
              />
            </label>
            {(parsed.slot || parsed.cost || parsed.when) && (
              <div className="flex flex-wrap gap-2 text-sm" data-testid="voice-detected">
                {parsed.slot && <span className="chip bg-brand-50 px-3 py-1 text-brand-700">🍽 {slotLabels[parsed.slot]}</span>}
                {parsed.cost && <span className="chip bg-brand-50 px-3 py-1 text-brand-700">₹{parsed.cost}</span>}
                {parsed.when && <span className="chip bg-indigo-50 px-3 py-1 text-indigo-800">🗓 {ml ? "ഇന്നലെ" : "Yesterday"}</span>}
              </div>
            )}
            <button type="button" className="btn w-full min-h-14 text-base" disabled={!text.trim() || busy || speech.listening} onClick={() => onDone(parsed)}>
              {busy ? (ml ? "കണക്കാക്കുന്നു…" : "Working it out…") : ml ? "കലോറി കണക്കാക്കുക" : "Work out the calories"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
