import type { LabFlag } from "@fiteat/core";

const STYLE: Record<LabFlag["severity"], string> = {
  ok: "bg-brand-50 text-brand-700",
  watch: "bg-amber-50 text-amber-800",
  consult: "bg-red-50 text-red-700",
};

export function LabFlags({ flags, showNormal = false }: { flags: LabFlag[]; showNormal?: boolean }) {
  const shown = showNormal ? flags : flags.filter((f) => f.status !== "normal");
  if (!shown.length) return <p className="text-sm text-stone-600">All interpreted markers are in the usual range.</p>;
  return (
    <ul className="space-y-2">
      {shown.map((f) => (
        <li key={f.code + f.name} className={`rounded-xl px-3 py-2 text-sm ${STYLE[f.severity]}`}>
          <span className="font-medium">
            {f.name}: {f.value} {f.unit}
          </span>{" "}
          <span className="uppercase text-xs">({f.status})</span>
          <div className="text-xs opacity-90">{f.message}</div>
        </li>
      ))}
    </ul>
  );
}
