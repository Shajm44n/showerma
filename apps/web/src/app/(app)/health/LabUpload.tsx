"use client";

import { LabMarkerCode, type LabMarker } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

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
      <form onSubmit={upload} className="flex flex-wrap items-center gap-3">
        <input name="file" type="file" accept="application/pdf,image/*" required className="text-sm" />
        <button className="btn" disabled={busy}>
          {busy && !report ? "Reading report..." : "Read report"}
        </button>
      </form>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {done && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Saved. Your plan and companion now use these values.</p>}

      {report && (
        <div className="space-y-3">
          <p className="text-sm">
            Please check these values against your report{report.labName ? ` from ${report.labName}` : ""}
            {report.takenOn ? ` (${report.takenOn})` : ""}. Fix anything that was read wrongly.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-stone-500">
                <tr>
                  <th className="py-1 pr-2">Test</th>
                  <th className="py-1 pr-2">Type</th>
                  <th className="py-1 pr-2">Value</th>
                  <th className="py-1 pr-2">Unit</th>
                  <th className="py-1">Remove</th>
                </tr>
              </thead>
              <tbody>
                {report.markers.map((m, i) => (
                  <tr key={i} className="border-t border-stone-100">
                    <td className="py-1 pr-2">{m.name}</td>
                    <td className="py-1 pr-2">
                      <select className="input" value={m.code} onChange={(e) => update(i, { code: e.target.value as LabMarker["code"] })}>
                        {LabMarkerCode.options.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1 pr-2">
                      <input className="input w-24" type="number" step="any" value={m.value} onChange={(e) => update(i, { value: Number(e.target.value) })} />
                    </td>
                    <td className="py-1 pr-2">
                      <input className="input w-24" value={m.unit} onChange={(e) => update(i, { unit: e.target.value })} />
                    </td>
                    <td className="py-1">
                      <button
                        type="button"
                        className="text-red-600"
                        onClick={() => setReport((r) => r && { ...r, markers: r.markers.filter((_, j) => j !== i) })}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn" onClick={confirm} disabled={busy}>
            Values are correct, save
          </button>
        </div>
      )}
    </div>
  );
}
