import { cn } from "@/lib/cn";
import type { Line } from "@/lib/transcript";
import { openAmbiguities, type Item } from "@/lib/types";

const seconds = (t?: string) => (t ? t.split(":").reduce((a, p) => a * 60 + Number(p), 0) : null);

/** The meeting as a tape: one tick per line, taller where something came out of it. Drawn from the transcript. */
export function Tape({ lines, items, selected, className, mini }: { lines: Line[]; items: Item[]; selected?: number | null; className?: string; mini?: boolean }) {
  if (lines.length < 2) return null;
  const times = lines.map((l) => seconds(l.time));
  const timed = times.every((t) => t !== null) && times[times.length - 1]! > times[0]!;
  const x = (i: number) => (timed ? (times[i]! - times[0]!) / (times[times.length - 1]! - times[0]!) : i / (lines.length - 1)) * 99 + 0.5;
  const kind = (n: number) => {
    const mine = items.filter((it) => it.evidence.some((e) => e.line === n));
    if (!mine.length) return "none";
    if (mine.some((it) => it.kind === "action" && !it.done && openAmbiguities(it).length)) return "call";
    return mine.some((it) => it.kind === "action") ? "action" : "decision";
  };
  const H = { none: 8, action: 28, call: 28, decision: 19 };
  const FILL = { none: "var(--muted-foreground)", action: "var(--marker)", call: "var(--amber)", decision: "var(--foreground)" };
  const count = (k: string) => lines.filter((l) => kind(l.n) === k).length;
  return (
    <figure className={cn("min-w-0", className)}>
      <svg role="img" aria-label={`Meeting tape: ${lines.length} lines, ${count("action")} with clear actions, ${count("call")} with a call to make, ${count("decision")} with decisions.`} width="100%" height="34" className="block overflow-visible">
        <line x1="0" x2="100%" y1="33" y2="33" stroke="var(--border)" />
        {lines.map((l, i) => { const k = kind(l.n); return (
          <g key={l.n}>
            <rect x={`${x(i)}%`} y={33 - H[k]} width="3" height={H[k]} rx="1.5" fill={FILL[k]} opacity={k === "none" ? 0.4 : 1} transform="translate(-1.5)" />
            {selected === l.n && <circle cx={`${x(i)}%`} cy={33 - H[k] - 5} r="3.500" fill="var(--foreground)" />}
          </g>
        ); })}
      </svg>
      {!mini && <figcaption className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 font-mono text-[10px] text-muted-foreground">
        <span>{timed ? lines[0].time?.replace(/^00:/, "") : "Line 1"}</span>
        <span className="flex gap-3" aria-hidden>{[["Action", "bg-marker"], ["Your call", "bg-amber"], ["Decision", "bg-foreground"]].map(([l, c]) => <span key={l} className="flex items-center gap-1"><i className={cn("h-2 w-2 rounded-full", c)} />{l}</span>)}</span>
        <span>{timed ? lines[lines.length - 1].time?.replace(/^00:/, "") : `Line ${lines.length}`}</span>
      </figcaption>}
    </figure>
  );
}
