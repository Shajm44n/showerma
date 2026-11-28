/** Small weight trend line with the target weight as a dashed line. */
export function WeightChart({ points, target }: { points: { date: string; weightKg: number }[]; target?: number }) {
  if (points.length < 2) return <p className="text-sm text-stone-500">Log your weight on a few days to see your trend.</p>;
  const w = 300;
  const h = 100;
  const values = points.map((p) => p.weightKg).concat(target !== undefined ? [target] : []);
  const min = Math.min(...values) - 0.5;
  const max = Math.max(...values) + 0.5;
  const x = (i: number) => (i / (points.length - 1)) * (w - 16) + 8;
  const y = (v: number) => h - 8 - ((v - min) / (max - min)) * (h - 16);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.weightKg).toFixed(1)}`).join(" ");
  const first = points[0]!;
  const last = points.at(-1)!;
  const diff = Math.round((last.weightKg - first.weightKg) * 10) / 10;
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full" role="img" aria-label={`Weight from ${first.weightKg} to ${last.weightKg} kg`}>
        {target !== undefined && (
          <line x1="0" x2={w} y1={y(target)} y2={y(target)} strokeDasharray="4 4" className="stroke-stone-300" strokeWidth="1.5" />
        )}
        <path d={path} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="stroke-brand-600" />
        {points.map((p, i) => (
          <circle key={p.date + i} cx={x(i)} cy={y(p.weightKg)} r="3" className="fill-brand-600" />
        ))}
      </svg>
      <figcaption className="flex justify-between text-xs text-stone-500">
        <span>{first.date}</span>
        <span className="font-medium text-stone-700">
          {diff > 0 ? "+" : ""}
          {diff} kg{target !== undefined ? ` · target ${target} kg` : ""}
        </span>
        <span>{last.date}</span>
      </figcaption>
    </figure>
  );
}
