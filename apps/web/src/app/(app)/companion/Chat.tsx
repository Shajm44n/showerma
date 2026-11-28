"use client";

import { useEffect, useRef, useState } from "react";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const STARTERS = [
  "What should I eat for dinner tonight, and where can I get it?",
  "A high-protein snack under ₹50?",
  "How am I doing this week?",
];

export function Chat({ name, initial, prefill }: { name: string; initial: Msg[]; prefill?: string }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [input, setInput] = useState(prefill ?? "");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
    const append = (chunk: string) =>
      setMessages((m) => {
        const copy = [...m];
        const last = copy[copy.length - 1]!;
        copy[copy.length - 1] = { ...last, content: last.content + chunk };
        return copy;
      });
    try {
      const res = await fetch("/api/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        append((data as { error?: string }).error ?? "Sorry, something went wrong.");
        return;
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
    }
  }

  async function clearChat() {
    if (!confirm("Clear your whole chat with the coach? This can't be undone.")) return;
    const res = await fetch("/api/companion", { method: "DELETE" });
    if (res.ok) setMessages([]);
  }

  return (
    <div className="card flex h-[calc(100dvh-16rem)] min-h-80 flex-col sm:h-[65vh]">
      {messages.length > 0 && (
        <div className="-mt-1 mb-2 flex justify-end">
          <button type="button" className="rounded-lg px-2 py-1.5 text-sm text-stone-500 hover:bg-stone-100" onClick={clearChat} disabled={busy}>
            🗑 Clear chat
          </button>
        </div>
      )}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <div className="text-sm text-stone-600">
            <p>Hi {name}! I&apos;m here every day to help you eat well. Try:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s} className="btn-secondary text-left" onClick={() => sendMessage(s)}>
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
        <div ref={bottom} />
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
      >
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message your companion" maxLength={2000} />
        <button className="btn" disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
