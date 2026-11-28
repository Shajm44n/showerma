"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Browser speech: recognition (Chrome/Edge on Android and desktop, Safari 14.5+) and speech
 * synthesis. Audio is processed by the browser/OS speech service, not by FitEat.
 */

interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognizerCtor = new () => Recognizer;

export type SpeechLang = "en" | "ml";
const BCP47: Record<SpeechLang, string> = { en: "en-IN", ml: "ml-IN" };

function recognizerCtor(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Live speech-to-text: final text so far plus the words still being recognised. */
export function useSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognizer | null>(null);
  const onDone = useRef<((text: string) => void) | null>(null);
  const textRef = useRef("");

  useEffect(() => {
    // Feature detection has to run in the browser after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(Boolean(recognizerCtor()));
    return () => rec.current?.abort();
  }, []);

  const start = useCallback((lang: SpeechLang, done?: (text: string) => void) => {
    const Ctor = recognizerCtor();
    if (!Ctor) return;
    rec.current?.abort();
    const r = new Ctor();
    r.lang = BCP47[lang];
    r.interimResults = true;
    r.continuous = false; // stops by itself after a pause
    textRef.current = "";
    setFinalText("");
    setInterim("");
    setError(null);
    onDone.current = done ?? null;
    r.onresult = (e) => {
      let fin = "";
      let mid = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) fin += res[0].transcript;
        else mid += res[0].transcript;
      }
      textRef.current = fin.trim();
      setFinalText(fin.trim());
      setInterim(mid.trim());
    };
    r.onerror = (e) =>
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Allow microphone access for FitEat in your browser settings."
          : e.error === "no-speech"
            ? "I didn't hear anything. Tap the mic and speak."
            : e.error === "language-not-supported"
              ? "This phone can't recognise that language. Try the other one."
              : "Didn't catch that. Try again.",
      );
    r.onend = () => {
      setListening(false);
      setInterim("");
      const text = textRef.current;
      if (text) onDone.current?.(text);
    };
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);
  const cancel = useCallback(() => {
    onDone.current = null;
    rec.current?.abort();
    setListening(false);
  }, []);

  return { supported, listening, finalText, interim, error, start, stop, cancel, setFinalText };
}

/** Plain text for reading aloud: no markdown symbols, emoji or URLs. */
export function speakableText(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>|~]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Reads text aloud in an Indian English or Malayalam voice where the phone has one. */
export function speak(text: string, lang: SpeechLang, onEnd?: () => void) {
  if (!canSpeak()) return onEnd?.();
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(speakableText(text));
  u.lang = BCP47[lang];
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang === BCP47[lang]) ?? voices.find((v) => v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 1.02;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
