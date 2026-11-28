"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

interface KeyRow {
  id: string;
  label: string;
  hint: string;
  signedIn: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Lists assistants connected to FitEat (sign-in or manual key) and lets the user disconnect them. */
export function ConnectorKeys({ keys }: { mcpUrl: string; keys: KeyRow[] }) {
  const router = useRouter();
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      const res = await send<{ key: string }>("/api/connector/keys", { label: "Manual key" });
      setNewKey(res.key);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function revoke(id: string) {
    if (!confirm("Disconnect? That assistant will lose access to FitEat.")) return;
    await fetch(`/api/connector/keys/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {keys.length === 0 ? (
        <p className="text-sm text-stone-500">None yet.</p>
      ) : (
        <ul className="divide-y divide-stone-100 text-sm">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <div className="font-medium">
                  {k.label} {k.signedIn ? <span className="chip bg-brand-100 text-brand-700">signed in</span> : <span className="text-stone-500">· key …{k.hint}</span>}
                </div>
                <div className="text-xs text-stone-500">
                  Connected {new Date(k.createdAt).toLocaleDateString()} ·{" "}
                  {k.lastUsedAt ? `last used ${new Date(k.lastUsedAt).toLocaleString()}` : "not used yet"}
                </div>
              </div>
              <button type="button" className="btn-secondary shrink-0 text-red-700" onClick={() => revoke(k.id)}>
                Disconnect
              </button>
            </li>
          ))}
        </ul>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-stone-600">Advanced: connect with a key instead of signing in</summary>
        <div className="mt-2 space-y-2">
          <p className="text-stone-600">
            For assistants that don&apos;t support sign-in: create a key and send it as the header{" "}
            <code className="rounded bg-stone-100 px-1">Authorization: Bearer &lt;key&gt;</code>.
          </p>
          {newKey ? (
            <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p className="font-medium text-amber-900">Shown only once. Copy it now:</p>
              <div className="flex gap-2">
                <code data-testid="new-key" className="input flex items-center overflow-x-auto whitespace-nowrap bg-white text-sm">
                  Bearer {newKey}
                </code>
                <button
                  type="button"
                  className="btn shrink-0"
                  onClick={async () => {
                    await navigator.clipboard.writeText(`Bearer ${newKey}`).catch(() => {});
                    setCopied(true);
                  }}
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn-secondary" onClick={create}>
              Create connector key
            </button>
          )}
          {error && <p className="text-red-700">{error}</p>}
        </div>
      </details>
    </div>
  );
}
