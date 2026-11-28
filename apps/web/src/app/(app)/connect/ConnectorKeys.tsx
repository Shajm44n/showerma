"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

interface KeyRow {
  id: string;
  label: string;
  hint: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export function ConnectorKeys({ mcpUrl, keys }: { mcpUrl: string; keys: KeyRow[] }) {
  const router = useRouter();
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await send<{ key: string }>("/api/connector/keys", { label: "Claude" });
      setNewKey(res.key);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this key? Any assistant using it loses access to FitEat.")) return;
    await fetch(`/api/connector/keys/${id}`, { method: "DELETE" });
    router.refresh();
  }

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <span className="label">Server URL</span>
        <div className="flex gap-2">
          <code className="input flex items-center overflow-x-auto whitespace-nowrap bg-stone-50 text-sm">{mcpUrl}</code>
          <button type="button" className="btn-secondary shrink-0" onClick={() => copy("url", mcpUrl)}>
            {copied === "url" ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {newKey ? (
        <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">Your key is shown only once. Copy it now:</p>
          <div className="flex gap-2">
            <code data-testid="new-key" className="input flex items-center overflow-x-auto whitespace-nowrap bg-white text-sm">
              Bearer {newKey}
            </code>
            <button type="button" className="btn shrink-0" onClick={() => copy("key", `Bearer ${newKey}`)}>
              {copied === "key" ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="text-xs text-amber-900">
            Paste it as the value of the Authorization header. Anyone with this key can read your FitEat food data, so keep it
            private.
          </p>
        </div>
      ) : (
        <button type="button" className="btn w-full sm:w-auto" onClick={create} disabled={busy}>
          {busy ? "Creating…" : keys.length ? "Create another key" : "Create connector key"}
        </button>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}

      {keys.length > 0 && (
        <ul className="divide-y divide-stone-100 text-sm">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <div className="font-medium">
                  {k.label} · …{k.hint}
                </div>
                <div className="text-xs text-stone-500">
                  Created {new Date(k.createdAt).toLocaleDateString()} ·{" "}
                  {k.lastUsedAt ? `last used ${new Date(k.lastUsedAt).toLocaleString()}` : "not used yet"}
                </div>
              </div>
              <button type="button" className="btn-secondary shrink-0 text-red-700" onClick={() => revoke(k.id)}>
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
