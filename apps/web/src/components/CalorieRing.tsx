/** Circular "calories left" ring, like popular calorie-tracking apps. */
export function CalorieRing({ eaten, target, onDark = false }: { eaten: number; target: number; onDark?: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const ratio = target > 0 ? eaten / target : 0;
  const over = ratio > 1.1;
  const left = Math.round(target - eaten);
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className={onDark ? "stroke-white/25" : "stroke-stone-100"} />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, ratio))}
          className={over ? "stroke-amber-300" : onDark ? "stroke-white" : "stroke-brand-500"}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="text-4xl font-extrabold leading-none tracking-tight">{Math.abs(left)}</div>
        <div className={`mt-1 text-xs ${onDark ? "text-white/80" : "text-stone-500"}`}>{left >= 0 ? "kcal left" : "kcal over"}</div>
      </div>
    </div>
  );
}
