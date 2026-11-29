"use client";

import { OCCASIONS, type OccasionKind } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";
import { CloseIcon } from "@/components/Icons";

/** "I have a feast coming up": saves the date so Today shows before / on the day / after tips. */
export function OccasionPlanner({ today }: { today: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<OccasionKind>("feast");
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await send("/api/occasions", { kind, date });
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <label>
        <span className="label">Occasion</span>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as OccasionKind)}>
          {Object.entries(OCCASIONS).map(([k, o]) => (
            <option key={k} value={k}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Date</span>
        <input className="input" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <button className="btn">Add</button>
      {error && <p className="col-span-3 text-sm text-red-700">{error}</p>}
    </form>
  );
}

export function RemoveOccasion({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="-m-2 p-2 text-sm text-red-600"
      aria-label="Remove occasion"
      onClick={async () => {
        await fetch(`/api/occasions?id=${id}`, { method: "DELETE" });
        router.refresh();
      }}
    ><CloseIcon size={18} /></button>
  );
}
