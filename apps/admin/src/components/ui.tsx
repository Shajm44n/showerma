/** Small building blocks for admin pages. */
export function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card">
      <div className="muted text-xs">{label}</div>
      <div className="text-2xl font-semibold">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</div>
      {sub && <div className="muted text-xs">{sub}</div>}
    </div>
  );
}

/**
 * One series of daily counts as thin columns, one hue, with a hover tooltip per day
 * (the whole column is the hover target) and a table view underneath.
 */
export function DailyBars({ data, label }: { data: { day: string; value: number }[]; label: string }) {
  const W = 720, H = 150;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = W / Math.max(1, data.length);
  const bar = Math.max(2, Math.min(14, step - 4));
  const y = (v: number) => H * (1 - v / max);
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  // Date labels: the last day, then every 7th day back, never crowding each other.
  const shown = data.map((_, i) => (data.length - 1 - i) % 7 === 0);
  const pct = (i: number) => ((i + 0.5) / data.length) * 100;
  return (
    <figure className="space-y-2">
      <div className="relative pl-8">
        {ticks.map((t) => (
          <span key={t} className="muted absolute left-0 -translate-y-1/2 text-xs" style={{ top: `${(y(t) / H) * 150}px` }}>
            {t}
          </span>
        ))}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[150px] w-full" role="img" aria-label={`${label}, last ${data.length} days`}>
          {ticks.map((t) => (
            <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          {data.map((d, i) => {
            const x = i * step + step / 2;
            const h = H - y(d.value);
            return (
              <g key={d.day} className="group">
                <rect x={i * step} y={0} width={step} height={H} fill="transparent" className="group-hover:fill-[var(--brand-soft)]" />
                {h > 0 && <rect x={x - bar / 2} y={y(d.value)} width={bar} height={h} rx={2} fill="var(--brand)" />}
                <title>{`${d.day}: ${d.value} ${label.toLowerCase()}`}</title>
              </g>
            );
          })}
        </svg>
        <div className="relative h-5">
          {data.map((d, i) =>
            shown[i] ? (
              <span key={d.day} className="muted absolute top-1 -translate-x-1/2 text-xs whitespace-nowrap" style={{ left: `${pct(i)}%` }}>
                {d.day.slice(5)}
              </span>
            ) : null,
          )}
        </div>
      </div>
      <details className="text-sm">
        <summary className="muted cursor-pointer">Show as table</summary>
        <table className="data mt-2">
          <thead>
            <tr>
              <th>Day</th>
              <th className="num">{label}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.day}>
                <td>{d.day}</td>
                <td className="num">{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** A value as a thin horizontal bar inside a table cell (magnitude, one hue). */
export function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2 w-full min-w-16 rounded-full" style={{ background: "var(--line)" }} aria-hidden>
      <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: "var(--brand)" }} />
    </div>
  );
}

export function Pager({ base, offset, size, count }: { base: string; offset: number; size: number; count: number }) {
  const sep = base.includes("?") ? "&" : "?";
  return (
    <div className="flex justify-between text-sm">
      {offset > 0 ? <a className="link" href={`${base}${sep}offset=${Math.max(0, offset - size)}`}>← Newer</a> : <span />}
      {count === size ? <a className="link" href={`${base}${sep}offset=${offset + size}`}>Older →</a> : <span />}
    </div>
  );
}
