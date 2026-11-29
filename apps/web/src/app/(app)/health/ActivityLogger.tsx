"use client";

import { ACTIVITIES, type ActivityKind } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";
import { CloseIcon } from "@/components/Icons";

export function ActivityLogger({
  today,
  lang = "en",
}: {
  today: { id: string; kind: string; minutes: number; kcal: number }[];
  lang?: "en" | "ml";
}) {
  const router = useRouter();
  const [kind, setKind] = useState<ActivityKind>("brisk_walk");
  const [minutes, setMinutes] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = (k: string) => {
    const a = ACTIVITIES[k as ActivityKind];
    return a ? (lang === "ml" ? `${a.ml} (${a.label})` : a.label) : k;
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
        <label>
          <span className="label">Activity</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as ActivityKind)}>
            {Object.keys(ACTIVITIES).map((k) => (
              <option key={k} value={k}>
                {name(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Minutes</span>
          <input className="input" type="number" inputMode="numeric" min={5} max={300} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </label>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await send("/api/activities", { kind, minutes });
              router.refresh();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Add
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {today.length > 0 && (
        <ul className="divide-y divide-stone-100 text-sm">
          {today.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {name(a.kind)} · {a.minutes} min
              </span>
              <span className="flex items-center gap-2 text-stone-600">
                ~{Math.round(a.kcal)} kcal
                <button
                  type="button"
                  aria-label="Remove"
                  className="-m-2 p-2 text-red-600"
                  onClick={async () => {
                    await fetch(`/api/activities?id=${a.id}`, { method: "DELETE" });
                    router.refresh();
                  }}
                ><CloseIcon size={18} /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-stone-500">Half of the estimated calories burned is added to today&apos;s target, because estimates usually run high.</p>
    </div>
  );
}
