"use client";

import { LabMarkerCode, type LabMarker } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { send } from "@/lib/fetcher";
import { CloseIcon } from "@/components/Icons";

interface Extracted {
  id: string;
  takenOn?: string | null;
  labName?: string | null;
  markers: LabMarker[];
}

export function LabUpload() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Extracted | null>(null);
  const [done, setDone] = useState(false);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      setReport(await send<Extracted>("/api/labs", new FormData(e.currentTarget)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function update(i: number, patch: Partial<LabMarker>) {
    setReport((r) => r && { ...r, markers: r.markers.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  }

  async function confirm() {
    if (!report) return;
    setBusy(true);
    setError(null);
    try {
      await send(`/api/labs/${report.id}`, { markers: report.markers, takenOn: report.takenOn }, "PUT");
      setReport(null);
      setDone(true);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={upload} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          name="file"
          type="file"
          accept="application/pdf,image/*"
          required
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-brand-50 file:px-4 file:font-medium file:text-brand-700"
        />
        <button className="btn w-full sm:w-auto" disabled={busy}>
          {busy && !report ? "Reading report..." : "Read report"}
        </button>
      </form>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {done && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Saved. Your plan and companion now use these values.</p>}

      {report && (
        <div className="space-y-3">
          <AiNotice compact />
          <p className="text-sm">
            The AI read these values. Please check each one against your report{report.labName ? ` from ${report.labName}` : ""}
            {report.takenOn ? ` (${report.takenOn})` : ""}. Fix anything that was read wrongly.
          </p>
          <ul className="space-y-2">
            {report.markers.map((m, i) => (
              <li key={i} className="rounded-xl border border-stone-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{m.name}</div>
                  <button
                    type="button"
                    aria-label={`Remove ${m.name}`}
                    className="-m-2 p-2 text-red-600"
                    onClick={() => setReport((r) => r && { ...r, markers: r.markers.filter((_, j) => j !== i) })}
                  ><CloseIcon size={18} /></button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-xs text-stone-500">
                    Value
                    <input
                      className="input mt-0.5"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={m.value}
                      onChange={(e) => update(i, { value: Number(e.target.value) })}
                    />
                  </label>
                  <label className="text-xs text-stone-500">
                    Unit
                    <input className="input mt-0.5" value={m.unit} onChange={(e) => update(i, { unit: e.target.value })} />
                  </label>
                  <label className="col-span-2 text-xs text-stone-500">
                    Test type
                    <select className="input mt-0.5" value={m.code} onChange={(e) => update(i, { code: e.target.value as LabMarker["code"] })}>
                      {LabMarkerCode.options.map((c) => (
                        <option key={c} value={c}>
                          {c.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </li>
            ))}
          </ul>
          <button className="btn w-full sm:w-auto" onClick={confirm} disabled={busy}>
            Values are correct, save
          </button>
        </div>
      )}
    </div>
  );
}
