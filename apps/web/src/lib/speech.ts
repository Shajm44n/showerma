"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackClient } from "./clientTrack";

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
      trackClient("voice.start", { lang: String(r.lang || "") });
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

const VOICE_KEY = (lang: SpeechLang) => `fiteat.voice.${lang}`;

/**
 * Ranks the phone's voices so the most natural-sounding one comes first: neural / "Natural"
 * voices (Edge, Windows, newer Android), Indian English or Malayalam accents, and well-known
 * warm voices such as Microsoft Neerja or Google English (India). Robotic engines go last.
 */
export function voiceScore(v: { name: string; lang: string; localService?: boolean }, lang: SpeechLang): number {
  const name = v.name.toLowerCase();
  const l = v.lang.toLowerCase().replace("_", "-");
  let score = 0;
  if (l === BCP47[lang].toLowerCase()) score += 40;
  else if (l.startsWith(lang)) score += 15;
  else return -100;
  if (/natural|neural|online/.test(name)) score += 30;
  if (/premium|enhanced|studio|wavenet/.test(name)) score += 20;
  if (/google/.test(name)) score += 12;
  if (/neerja|sobhana|midhun|prabhat|heera|veena|rishi|isha/.test(name)) score += 18;
  if (/espeak|compact|robot/.test(name)) score -= 50;
  return score;
}

export function rankedVoices(lang: SpeechLang): SpeechSynthesisVoice[] {
  if (!canSpeak()) return [];
  return window.speechSynthesis
    .getVoices()
    .map((v) => ({ v, s: voiceScore(v, lang) }))
    .filter((x) => x.s > -100)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.v);
}

/** Voices load asynchronously in most browsers. */
export function useVoices(lang: SpeechLang) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [chosen, setChosen] = useState<string>("");
  useEffect(() => {
    if (!canSpeak()) return;
    const load = () => setVoices(rankedVoices(lang));
    // Voices and the saved choice exist only in the browser, after hydration.
     
    load();
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChosen(localStorage.getItem(VOICE_KEY(lang)) ?? "");
    } catch {
      /* ignore */
    }
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, [lang]);
  const choose = (name: string) => {
    setChosen(name);
    try {
      localStorage.setItem(VOICE_KEY(lang), name);
    } catch {
      /* ignore */
    }
  };
  return { voices, chosen, choose };
}

function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | undefined {
  const ranked = rankedVoices(lang);
  let saved = "";
  try {
    saved = localStorage.getItem(VOICE_KEY(lang)) ?? "";
  } catch {
    /* ignore */
  }
  return ranked.find((v) => v.name === saved) ?? ranked[0];
}

/** Short chunks: some browsers cut long utterances off after ~15 seconds. */
export function sentenceChunks(text: string, max = 220): string[] {
  const parts = text.match(/[^.!?।]+[.!?।]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = "";
  for (const p of parts) {
    if ((cur + p).length > max && cur) {
      out.push(cur.trim());
      cur = "";
    }
    cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

let audio: HTMLAudioElement | null = null;
let speakToken = 0;

function speakWithBrowser(text: string, lang: SpeechLang, onEnd?: () => void, token = speakToken) {
  if (!canSpeak()) return onEnd?.();
  const synth = window.speechSynthesis;
  const voice = pickVoice(lang);
  const chunks = sentenceChunks(speakableText(text));
  if (!chunks.length) return onEnd?.();
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang ?? BCP47[lang];
    if (voice) u.voice = voice;
    // Slightly slower and lower than default sounds calmer and more human.
    u.rate = 0.97;
    u.pitch = 0.98;
    if (i === chunks.length - 1) {
      u.onend = () => token === speakToken && onEnd?.();
      u.onerror = () => token === speakToken && onEnd?.();
    }
    synth.speak(u);
  });
}

/**
 * Reads text aloud in the most human voice available: FitEat's premium voice (server
 * text-to-speech, when configured) or the best natural voice on the phone.
 */
export function speak(text: string, lang: SpeechLang, onEnd?: () => void, opts: { premium?: boolean } = {}) {
  stopSpeaking();
  const token = ++speakToken;
  if (opts.premium && lang === "en") {
    fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: speakableText(text).slice(0, 1500), lang }) })
      .then(async (res) => {
        if (token !== speakToken) return;
        if (!res.ok) throw new Error("tts");
        const url = URL.createObjectURL(await res.blob());
        audio = new Audio(url);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          if (token === speakToken) onEnd?.();
        };
        await audio.play();
      })
      .catch(() => token === speakToken && speakWithBrowser(text, lang, onEnd, token));
    return;
  }
  speakWithBrowser(text, lang, onEnd, token);
}

export function stopSpeaking() {
  speakToken++;
  if (audio) {
    audio.pause();
    audio = null;
  }
  if (canSpeak()) window.speechSynthesis.cancel();
}
