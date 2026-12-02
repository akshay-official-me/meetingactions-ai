"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import type { Line } from "@/lib/transcript";

export function TranscriptView({ lines, evidenceLines, selected, scrollTo }: { lines: Line[]; evidenceLines: Set<number>; selected: Set<number>; scrollTo: { line: number; tick: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scrollTo || !box.current) return;
    const row = box.current.querySelector<HTMLElement>(`[data-line="${scrollTo.line}"]`);
    if (row) box.current.scrollTop = Math.max(0, row.offsetTop - box.current.clientHeight / 3);
  }, [scrollTo]);
  return (
    <div ref={box} data-print-flow tabIndex={0} role="region" aria-label="Transcript with evidence lines marked" className="relative max-h-[28rem] overflow-y-auto rounded-lg border border-border bg-card lg:max-h-[calc(100vh-8rem)]">
      <ol className="py-1 font-mono text-[12.5px] leading-relaxed">
        {lines.map((l) => (
          <li key={l.n} data-line={l.n} id={`line-${l.n}`} className={cn("grid grid-cols-[2.25rem_1fr] gap-x-2 px-3 py-1.5", selected.has(l.n) ? "line-sel" : evidenceLines.has(l.n) && "line-ev")}>
            <span className="select-none text-right text-muted-foreground">{l.n}</span>
            <span>
              {l.speaker && <b className="font-semibold text-foreground">{l.speaker}</b>}
              {l.time && <span className="ml-2 text-muted-foreground">{l.time}</span>}
              <span className="block font-sans text-[13.5px] text-foreground/90">{l.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
