"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function GroceryButton({ again = false }: { again?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2 print:hidden">
      <button
        type="button"
        className={again ? "btn-secondary" : "btn"}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await send("/api/plan/grocery", {});
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Making your list… (up to a minute)" : again ? "Make a new list" : "Make my grocery list"}
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
