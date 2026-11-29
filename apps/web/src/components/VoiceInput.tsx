"use client";

import { useEffect, useRef, useState } from "react";
import { MicIcon } from "./Icons";
import { trackClient } from "@/lib/clientTrack";

/* Minimal typing for the browser Web Speech API (Chrome on Android supports it). */
interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type SpeechCtor = new () => SpeechRecognitionLike;

function getRecognizer(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Speak instead of typing: Malayalam (ml-IN) or Indian English (en-IN). Hidden where the
 * browser has no speech recognition. Speech is processed by the browser/OS, not FitEat.
 */
export function VoiceInput({
  onText,
  defaultLang = "en",
  labels,
}: {
  onText: (text: string) => void;
  defaultLang?: "en" | "ml";
  labels: { speak: string; listening: string };
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<"en" | "ml">(defaultLang);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    // Feature detection must run in the browser after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(Boolean(getRecognizer()));
    return () => rec.current?.stop();
  }, []);

  if (!supported) return null;

  function toggle() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Ctor = getRecognizer();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = lang === "ml" ? "ml-IN" : "en-IN";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i]!.isFinal) text += e.results[i]![0].transcript;
      if (text.trim()) onText(text.trim());
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Allow microphone access to speak." : "Didn't catch that. Try again.");
    r.onend = () => setListening(false);
    rec.current = r;
    setError(null);
    setListening(true);
    r.start();
    trackClient("voice.start");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={listening}
        className={`btn-secondary ${listening ? "border-red-400 text-red-700" : ""}`}
      >
        <MicIcon /> {listening ? labels.listening : labels.speak}
      </button>
      <div className="flex overflow-hidden rounded-xl border border-stone-300 text-sm" role="group" aria-label="Speech language">
        {(["ml", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            className={`min-h-11 px-3 ${lang === l ? "bg-brand-600 text-white" : "bg-white text-stone-700"}`}
          >
            {l === "ml" ? "മലയാളം" : "English"}
          </button>
        ))}
      </div>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
