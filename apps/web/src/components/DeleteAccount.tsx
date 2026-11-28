"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteAccount() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4">
      <label className="block text-sm">
        <span className="label text-red-900">Type DELETE to confirm</span>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button
        type="button"
        className="btn w-full bg-red-600 hover:bg-red-700"
        disabled={busy || text !== "DELETE"}
        onClick={async () => {
          setBusy(true);
          const res = await fetch("/api/account", { method: "DELETE" });
          if (res.ok) {
            router.replace("/?deleted=1");
            router.refresh();
          }
          else {
            setError("Couldn't delete your account. Please try again.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Deleting…" : "Delete my account permanently"}
      </button>
    </div>
  );
}
