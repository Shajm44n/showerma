import { CANONICAL_UNIT, LabMarkerSchema, normalizeMarker, type LabMarkerCode } from "@fiteat/core";
import { z } from "zod";

const TRACKED: { code: LabMarkerCode; name: string }[] = [
  { code: "hba1c", name: "HbA1c" },
  { code: "fasting_glucose", name: "Fasting glucose" },
  { code: "ldl", name: "LDL" },
  { code: "triglycerides", name: "Triglycerides" },
  { code: "hdl", name: "HDL" },
  { code: "vitamin_d", name: "Vitamin D" },
  { code: "hemoglobin", name: "Haemoglobin" },
];

/** Marker values across confirmed blood reports, oldest to newest, with a small trend line. */
export function LabTrends({ reports }: { reports: { date: string; markers: unknown }[] }) {
  const rows = TRACKED.map(({ code, name }) => {
    const points = reports.flatMap((r) => {
      const parsed = z.array(LabMarkerSchema).safeParse(r.markers);
      const m = parsed.success ? parsed.data.find((x) => x.code === code) : undefined;
      const n = m ? normalizeMarker(m) : null;
      return n ? [{ date: r.date, value: n.value }] : [];
    });
    return { code, name, unit: CANONICAL_UNIT[code] ?? "", points };
  }).filter((r) => r.points.length > 0);

  if (!rows.length) return <p className="text-sm text-stone-500">Your results will appear here after you confirm a report.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-stone-500">
          <tr>
            <th className="py-1 pr-2 font-medium">Test</th>
            <th className="py-1 pr-2 font-medium">Trend</th>
            <th className="py-1 pr-2 font-medium">First</th>
            <th className="py-1 font-medium">Latest</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const first = r.points[0]!;
            const last = r.points.at(-1)!;
            return (
              <tr key={r.code} className="border-t border-stone-100">
                <td className="py-2 pr-2 font-medium">{r.name}</td>
                <td className="py-2 pr-2">
                  <Spark values={r.points.map((p) => p.value)} />
                </td>
                <td className="py-2 pr-2 text-stone-600">
                  {first.value} {r.unit}
                  <div className="text-xs text-stone-400">{first.date}</div>
                </td>
                <td className="py-2">
                  {last.value} {r.unit}
                  <div className="text-xs text-stone-400">{last.date}</div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-xs text-stone-400">1 result</span>;
  const w = 80;
  const h = 24;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (w - 4) + 2},${h - 2 - ((v - min) / span) * (h - 4)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" className="text-brand-600" />
    </svg>
  );
}
