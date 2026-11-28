"use client";

import { useState } from "react";
import { send } from "@/lib/fetcher";

export function ReportActions({ activeLinks }: { activeLinks: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [links, setLinks] = useState(activeLinks);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3 print:hidden">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => window.print()}>
          Print / save as PDF
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            setError(null);
            try {
              const r = await send<{ url: string }>("/api/report", {});
              setUrl(r.url);
              setLinks((n) => n + 1);
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          Share with my doctor
        </button>
        {links > 0 && (
          <button
            type="button"
            className="btn-secondary text-red-700"
            onClick={async () => {
              await fetch("/api/report", { method: "DELETE" });
              setLinks(0);
              setUrl(null);
            }}
          >
            Stop sharing ({links})
          </button>
        )}
      </div>
      {url && (
        <div className="rounded-xl bg-brand-50 p-3 text-sm">
          Anyone with this link can view this summary for 14 days:
          <div className="mt-1 flex gap-2">
            <input className="input text-xs" readOnly value={url} onFocus={(e) => e.currentTarget.select()} data-testid="share-url" />
            <a className="btn-secondary shrink-0" href={`https://wa.me/?text=${encodeURIComponent(`My FitEat food summary: ${url}`)}`} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
