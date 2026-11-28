"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MicIcon } from "@/components/Icons";
import { canSpeak, speak, stopSpeaking, useSpeechRecognition, useVoices, type SpeechLang } from "@/lib/speech";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

type Mode = "idle" | "listening" | "thinking" | "speaking";
const TALK_BACK_KEY = "fiteat.talkBack";

export function Chat({
  name,
  initial,
  prefill,
  starters,
  lang = "en",
  premiumVoice = false,
}: {
  name: string;
  initial: Msg[];
  prefill?: string;
  starters: string[];
  lang?: SpeechLang;
  /** Server text-to-speech (human-sounding) is configured. */
  premiumVoice?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [input, setInput] = useState(prefill ?? "");
  const [busy, setBusy] = useState(false);
  const [talkBack, setTalkBack] = useState(false);
  const [ttsOk, setTtsOk] = useState(false);
  const [conversation, setConversation] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const bottom = useRef<HTMLDivElement>(null);
  const speech = useSpeechRecognition();
  const { voices, chosen, choose } = useVoices(lang);
  const [voiceMenu, setVoiceMenu] = useState(false);
  const usePremium = premiumVoice && lang === "en" && chosen !== "__phone__";
  const convoRef = useRef(false);

  useEffect(() => {
    // Browser-only settings, read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTtsOk(canSpeak());
    try {
      setTalkBack(localStorage.getItem(TALK_BACK_KEY) === "1");
    } catch {
      /* private mode */
    }
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(
    async (text: string): Promise<string> => {
      const message = text.trim();
      if (!message) return "";
      setInput("");
      setBusy(true);
      setMode("thinking");
      setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
      let reply = "";
      const append = (chunk: string) => {
        reply += chunk;
        setMessages((m) => {
          const copy = [...m];
          const last = copy[copy.length - 1]!;
          copy[copy.length - 1] = { ...last, content: last.content + chunk };
          return copy;
        });
      };
      try {
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          append((data as { error?: string }).error ?? "Sorry, something went wrong.");
          return reply;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          append(decoder.decode(value, { stream: true }));
        }
      } catch {
        append("Sorry, I couldn't reach the server.");
      } finally {
        setBusy(false);
        setMode("idle");
      }
      return reply;
    },
    [],
  );

  /** Send, then (optionally) read the reply aloud, then (in conversation mode) listen again. */
  const exchange = useCallback(
    async (text: string, opts: { speakReply: boolean }) => {
      const reply = await sendMessage(text);
      if (!reply || !opts.speakReply) return;
      setMode("speaking");
      speak(
        reply,
        lang,
        () => {
          setMode("idle");
          if (convoRef.current) listenOnce(true);
        },
        { premium: usePremium },
      );
    },
    // listenOnce is defined below and stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sendMessage, lang, usePremium],
  );

  function listenOnce(inConversation: boolean) {
    stopSpeaking();
    setMode("listening");
    speech.start(lang, (heard) => {
      setMode("idle");
      void exchange(heard, { speakReply: inConversation || talkBack });
    });
  }

  // Leave "listening" when recognition stops without text (silence or error).
  useEffect(() => {
    if (!speech.listening && mode === "listening") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("idle");
      if (convoRef.current && speech.error) endConversation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.listening]);

  function startConversation() {
    convoRef.current = true;
    setConversation(true);
    listenOnce(true);
  }
  function endConversation() {
    convoRef.current = false;
    setConversation(false);
    speech.cancel();
    stopSpeaking();
    setMode("idle");
  }

  function toggleTalkBack() {
    const next = !talkBack;
    setTalkBack(next);
    if (!next) stopSpeaking();
    try {
      localStorage.setItem(TALK_BACK_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  async function clearChat() {
    if (!confirm("Clear your whole chat with the coach? This can't be undone.")) return;
    const res = await fetch("/api/companion", { method: "DELETE" });
    if (res.ok) setMessages([]);
  }

  const status: Record<Mode, string> = {
    idle: conversation ? "Your turn: tap the mic" : "",
    listening: "Listening…",
    thinking: "Thinking…",
    speaking: "Speaking… tap to interrupt",
  };

  return (
    <div className="card flex h-[calc(100dvh-15rem)] min-h-96 flex-col sm:h-[68vh]">
      <div className="-mt-1 mb-2 flex items-center justify-between gap-2">
        {ttsOk ? (
          <span className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTalkBack}
              aria-pressed={talkBack}
              className={`rounded-full px-3 py-1.5 text-sm ${talkBack ? "bg-brand-50 font-semibold text-brand-700" : "text-stone-500 hover:bg-stone-100"}`}
              data-testid="talk-back"
            >
              {talkBack ? "🔊 Talks back" : "🔇 Talk back off"}
            </button>
            <button type="button" onClick={() => setVoiceMenu((v) => !v)} className="rounded-full px-3 py-1.5 text-sm text-stone-500 hover:bg-stone-100" aria-expanded={voiceMenu} data-testid="voice-menu">
              🎙 Voice
            </button>
          </span>
        ) : (
          <span />
        )}
        {messages.length > 0 && (
          <button type="button" className="rounded-lg px-2 py-1.5 text-sm text-stone-500 hover:bg-stone-100" onClick={clearChat} disabled={busy}>
            🗑 Clear chat
          </button>
        )}
      </div>

      {voiceMenu && (
        <div className="mb-2 space-y-2 rounded-2xl bg-stone-50 p-3 text-sm" data-testid="voice-picker">
          <label className="block">
            <span className="label">Who should I sound like?</span>
            <select className="input" value={chosen || (usePremium ? "" : (voices[0]?.name ?? ""))} onChange={(e) => choose(e.target.value)} aria-label="Voice">
              {premiumVoice && lang === "en" && <option value="">✨ FitEat human voice (premium)</option>}
              {premiumVoice && lang === "en" && <option value="__phone__">Best voice on this phone</option>}
              {voices.slice(0, 12).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name.replace(/^Microsoft |^Google /, "")} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn-secondary !min-h-10"
            onClick={() => speak(lang === "ml" ? "നമസ്കാരം! ഇന്ന് എന്ത് കഴിക്കണം എന്ന് നമുക്ക് നോക്കാം." : "Hey! Let's figure out what's for lunch, without blowing the budget.", lang, undefined, { premium: usePremium })}
          >
            ▶ Hear it
          </button>
          <p className="text-xs text-stone-500">
            The most natural voices are the ones marked Natural, Neural or Online (Edge, Windows, newer Android). You can add more
            voices in your phone&apos;s text-to-speech settings.
          </p>
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
        {messages.length === 0 && (
          <div className="space-y-3 text-sm text-stone-700">
            <p>
              Hi {name}. Think of me as your food consultant on call: I know your targets, budget, plan and blood report, and
              I&apos;ll give you straight answers (with the occasional joke). Type, or tap the mic and just talk.
            </p>
            <div className="flex flex-wrap gap-2" data-testid="starters">
              {starters.map((s) => (
                <button key={s} type="button" className="btn-secondary !min-h-10 text-left text-sm" onClick={() => void exchange(s, { speakReply: talkBack })}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-[15px] sm:text-sm ${
                m.role === "user" ? "bg-brand-600 text-white" : "bg-stone-100 text-stone-900"
              }`}
            >
              {m.content || "…"}
            </div>
          </div>
        ))}
        {mode === "listening" && (speech.finalText || speech.interim) && (
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl border border-dashed border-brand-500 px-4 py-2 text-[15px] text-stone-600" data-testid="live-transcript">
              {speech.finalText} <span className="text-stone-400">{speech.interim}</span>
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {(status[mode] || speech.error) && (
        <p className={`mt-2 text-center text-sm ${speech.error ? "text-red-700" : "text-brand-700"}`} aria-live="polite" data-testid="chat-status">
          {speech.error && mode === "idle" ? speech.error : status[mode]}
        </p>
      )}

      {conversation ? (
        <div className="mt-3 flex items-center justify-center gap-4" data-testid="conversation">
          <button
            type="button"
            onClick={() => (mode === "speaking" ? (stopSpeaking(), listenOnce(true)) : mode === "listening" ? speech.stop() : listenOnce(true))}
            disabled={mode === "thinking"}
            aria-label={mode === "listening" ? "Stop listening" : "Speak"}
            className={`relative flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg ${mode === "listening" ? "bg-red-500" : "bg-brand-600"} disabled:opacity-50`}
          >
            {mode === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60" aria-hidden />}
            <span className="relative scale-150">
              <MicIcon />
            </span>
          </button>
          <button type="button" className="btn-secondary" onClick={endConversation}>
            End conversation
          </button>
        </div>
      ) : (
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void exchange(input, { speakReply: talkBack });
          }}
        >
          {speech.supported && (
            <button
              type="button"
              onClick={() => (mode === "listening" ? speech.stop() : listenOnce(false))}
              disabled={busy}
              aria-label={mode === "listening" ? "Stop listening" : "Speak your message"}
              aria-pressed={mode === "listening"}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${mode === "listening" ? "bg-red-500 text-white" : "bg-brand-50 text-brand-700"}`}
              data-testid="chat-mic"
            >
              <MicIcon />
            </button>
          )}
          <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask your food consultant" maxLength={2000} aria-label="Message" />
          <button className="btn" disabled={busy || !input.trim()}>
            Send
          </button>
        </form>
      )}
      {!conversation && speech.supported && ttsOk && (
        <button type="button" className="mt-2 text-center text-sm font-medium text-brand-700" onClick={startConversation} data-testid="start-conversation">
          🎙 Talk it through, hands-free
        </button>
      )}
    </div>
  );
}
