import Link from "next/link";
/** Small dependency-free charts drawn from app data. The page passes each series its colour, so a colour keeps one meaning. */
export function Fig({ title, note, children, table }: { title: string; note?: string; children: React.ReactNode; table?: { head: string[]; rows: (string | number)[][] } }) {
  return (
    <figure className="ticket min-w-0 p-4 pl-5">
      <figcaption className="mb-3"><span className="block font-display text-lg font-semibold">{title}</span>{note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}</figcaption>
      {children}
      {table && (
        <details className="mt-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground underline-offset-4 hover:underline">Show the numbers</summary>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${title}: data table`}>
            <table className="w-full min-w-[260px] text-left text-xs">
              <thead><tr className="border-b border-border text-muted-foreground">{table.head.map((h) => <th key={h} scope="col" className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-border/60">{r.map((c, j) => <td key={j} className="py-1.5 pr-3">{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
export type Series = { name: string; fill: string };
export function Legend({ series }: { series: Series[] }) {
  return <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">{series.map((x) => <li key={x.name} className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm" style={{ background: x.fill }} />{x.name}</li>)}</ul>;
}
/** Horizontal stacked bars. Each row's parts follow the series order; the total is printed at the end. Labels wrap in full. */
export function Bars({ rows, series, label, stacked }: { rows: { label: string; sub?: string; parts: number[] }[]; series: Series[]; label: string; stacked?: boolean }) {
  const sum = (p: number[]) => p.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...rows.map((r) => sum(r.parts)));
  return (
    <ul aria-label={label} className={stacked ? "space-y-3.5" : "space-y-2.5"}>
      {rows.map((r, k) => (
        <li key={k} className={stacked ? "grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-x-3 gap-y-1 text-sm" : "grid grid-cols-[minmax(0,7rem)_1fr_2rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_2rem]"}>
          <span className={stacked ? "col-span-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 leading-snug" : "min-w-0 break-words leading-snug"}><span className="min-w-0 break-words">{r.label}</span>{r.sub && <span className="font-mono text-[11px] text-muted-foreground">{r.sub}</span>}</span>
          <span className="flex h-3.5 min-w-0" aria-hidden>
            <span className="sweep flex h-3.5 gap-px overflow-hidden rounded-sm" style={{ width: `${(sum(r.parts) / max) * 100}%` }}>{r.parts.map((n, i) => n > 0 && <span key={i} className="block h-3.5" style={{ flex: `${n} 1 0`, background: series[i].fill }} />)}</span>
          </span>
          <span className="text-right font-mono text-xs font-semibold">{sum(r.parts)}<span className="sr-only">: {r.parts.map((n, i) => `${n} ${series[i].name.toLowerCase()}`).join(", ")}</span></span>
        </li>
      ))}
    </ul>
  );
}
export function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  return (
    <div className="ticket min-w-0 p-4 pl-5">
      <p className="kicker">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      {href && <Link href={href} className="mt-1 inline-flex min-h-11 min-w-11 items-center text-sm font-semibold underline decoration-marker decoration-2 underline-offset-4">View<span className="sr-only"> {label}</span></Link>}
    </div>
  );
}
export function Meter({ value, max, label, done }: { value: number; max: number; label: string; done?: boolean }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-full bg-muted"><div className={done ? "h-full bg-ok" : "h-full bg-foreground"} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>;
}
