"use client";

import { useState } from "react";
import { SparklesIcon } from "@/components/Icons";

/**
 * Copies a ready-made request (with the user's calories, budget and diet) and opens Claude.
 * claude.ai may prefill it from ?q=; if not, the user just pastes.
 */
export function AskClaude({ prompt, label = "Ask Claude to find it on Zomato" }: { prompt: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const url = `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
  return (
    <div className="space-y-2">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="btn w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(prompt);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        <SparklesIcon size={18} />
        {label}
      </a>
      <p className="text-xs text-stone-500">
        {copied ? "Request copied. If Claude opens empty, just paste it. " : "Opens Claude with your request. "}
        <button
          type="button"
          className="underline"
          onClick={async () => {
            await navigator.clipboard.writeText(prompt).catch(() => {});
            setCopied(true);
          }}
        >
          Copy request
        </button>
      </p>
    </div>
  );
}
