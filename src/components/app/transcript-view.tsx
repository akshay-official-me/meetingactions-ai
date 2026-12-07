"use client";
import { cn } from "@/lib/cn";
import type { Line } from "@/lib/transcript";

const clock = (t?: string) => t?.replace(/^00:/, "");

/** The record itself: numbered lines on a ruled sheet. Lines that produced an item are inked and can be followed back. */
export function TranscriptView({ lines, evidenceLines, selected, hot, onPick, onHover }: { lines: Line[]; evidenceLines: Set<number>; selected: Set<number>; hot?: Set<number>; onPick?: (line: number) => void; onHover?: (line: number | null) => void }) {
  return (
    <div data-print-flow tabIndex={0} role="region" aria-label="Transcript with evidence lines marked" className="sheet overflow-hidden py-2">
      <ol>
        {lines.map((l) => {
          const ev = evidenceLines.has(l.n);
          return (
            <li key={l.n} data-line={l.n} onMouseEnter={() => ev && onHover?.(l.n)} onMouseLeave={() => ev && onHover?.(null)}
              className={cn("ln", ev && "ln-ev", hot?.has(l.n) && "ln-hot", selected.has(l.n) && "line-sel")}>
              <span className="ln-no">{l.n}</span>
              <div className="min-w-0">
                {(l.speaker || l.time) && <p className="flex flex-wrap items-baseline gap-x-2 leading-tight">
                  {l.speaker && <b className="text-[12.5px] font-semibold">{l.speaker}</b>}
                  {l.time && <span className="font-mono text-[10px] text-muted-foreground">{clock(l.time)}</span>}
                </p>}
                <p className={cn("ln-text break-words", !ev && "text-muted-foreground")}><span className={cn(ev && "sweep-in")} style={ev ? { animationDelay: `${Math.min(l.n * 40, 700)}ms` } : undefined}>{l.text}</span></p>
              </div>
              {ev && onPick && <button type="button" onClick={() => onPick(l.n)} aria-label={`Go to what was taken from line ${l.n}`} className="no-print absolute inset-0 h-full w-full cursor-pointer rounded-sm" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
