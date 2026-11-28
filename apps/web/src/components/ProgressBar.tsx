export function ProgressBar({ label, eaten, target, unit }: { label: string; eaten: number; target: number; unit: string }) {
  const pct = target > 0 ? Math.min(100, (eaten / target) * 100) : 0;
  const over = eaten > target * 1.1;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={over ? "text-amber-700" : "text-stone-600"}>
          {eaten} / {target} {unit}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-stone-100">
        <div className={`h-2 rounded-full ${over ? "bg-amber-500" : "bg-brand-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
