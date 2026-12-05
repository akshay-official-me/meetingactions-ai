"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Line } from "@/lib/transcript";
import { openAmbiguities, type Item } from "@/lib/types";
import { TranscriptView } from "./transcript-view";

export type Sel = { id: string; line: number; tick: number } | null;
type Path = { id: string; d: string; kind: "" | "thread-call" | "thread-done" };
type Layout = { y: Record<string, number>; height: number; paths: Path[]; width: number; total: number } | null;
const GAP = 12;
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Places each slip level with its line, then pushes neighbours apart. The selected slip gets its exact spot. */
export function place(rows: { want: number; h: number }[], pin: number): number[] {
  const y = rows.map((r) => r.want);
  const start = pin >= 0 ? pin : 0;
  for (let i = start + 1; i < rows.length; i++) y[i] = Math.max(rows[i].want, y[i - 1] + rows[i - 1].h + GAP);
  for (let i = start - 1; i >= 0; i--) y[i] = Math.min(rows[i].want, y[i + 1] - rows[i].h - GAP);
  if (rows.length && y[0] < 0) {
    y[0] = 0;
    for (let i = 1; i < rows.length; i++) y[i] = Math.max(y[i], y[i - 1] + rows[i - 1].h + GAP);
  }
  return y;
}

/**
 * The signature layout: the transcript on the left, what was taken from it on the right, each joined to its line.
 * On narrow screens the slips stand alone and each opens its own line in place.
 */
export function Record({ lines, items, sel, onSelect, slip, before, after, transcript = true }: {
  lines: Line[]; items: Item[]; sel: Sel; onSelect: (id: string, line: number) => void;
  slip: (it: Item, n: number, hover: (on: boolean) => void) => ReactNode; before?: ReactNode; after?: ReactNode; transcript?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState<Layout>(null);
  const [hover, setHover] = useState<string | null>(null);
  const sorted = [...items].sort((a, b) => a.evidence[0].line - b.evidence[0].line);
  const key = sorted.map((i) => `${i.id}:${i.evidence[0].line}:${i.done ? 1 : 0}:${openAmbiguities(i).length}`).join("|");
  const data = useRef({ sorted, sel });
  useIso(() => { data.current = { sorted, sel }; });

  const measure = useCallback(() => {
    const box = root.current, ul = list.current;
    if (!box || !ul || !window.matchMedia("(min-width: 1024px)").matches) return setLayout(null);
    const sheet = box.querySelector<HTMLElement>("[data-sheet]");
    if (!sheet) return setLayout(null);
    const { sorted: rows, sel: s } = data.current;
    const base = box.getBoundingClientRect(), left = sheet.getBoundingClientRect(), right = ul.getBoundingClientRect();
    const offset = right.top - base.top;
    const found = rows.map((it) => {
      const lineNo = s?.id === it.id ? s.line : it.evidence[0].line;
      const line = sheet.querySelector<HTMLElement>(`[data-line="${lineNo}"]`)?.getBoundingClientRect();
      const li = ul.querySelector<HTMLElement>(`[data-slip="${it.id}"]`);
      const mid = line ? line.top - base.top + Math.min(line.height / 2, 30) : offset;
      return { it, mid, want: Math.max(0, mid - offset - 30), h: li?.offsetHeight ?? 0 };
    });
    const y = place(found, found.findIndex((r) => r.it.id === s?.id));
    const x1 = left.right - base.left - 1, x2 = right.left - base.left, bend = (x2 - x1) * 0.6;
    const paths: Path[] = found.map((r, i) => {
      const end = offset + y[i] + 30;
      return { id: r.it.id, d: `M${x1} ${r.mid}C${x1 + bend} ${r.mid} ${x2 - bend} ${end} ${x2} ${end}`, kind: r.it.done ? "thread-done" : openAmbiguities(r.it).length ? "thread-call" : "" };
    });
    const height = found.reduce((a, r, i) => Math.max(a, y[i] + r.h), 0);
    const next = { y: Object.fromEntries(found.map((r, i) => [r.it.id, Math.round(y[i])])), height, paths, width: base.width, total: Math.max(left.height, offset + height) };
    setLayout((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);

  useIso(() => { measure(); }, [measure, key, sel?.id, sel?.line, sel?.tick]);
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    root.current?.querySelectorAll<HTMLElement>("[data-sheet], [data-slip], .slip-head").forEach((el) => ro.observe(el));
    if (root.current) ro.observe(root.current);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure, key]);
  // Following a line or a quote brings both ends into view.
  useEffect(() => {
    if (!sel || !root.current) return;
    const t = setTimeout(() => root.current?.querySelector(`[data-line="${sel.line}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    return () => clearTimeout(t);
  }, [sel]);

  const evidence = new Set(items.flatMap((i) => i.evidence.map((e) => e.line)));
  const byLine = (n: number) => sorted.find((i) => i.evidence.some((e) => e.line === n));
  const hot = new Set(sorted.find((i) => i.id === hover)?.evidence.map((e) => e.line) ?? []);
  return (
    <div ref={root} className="record" data-placed={layout ? "" : undefined}>
      {transcript && <div data-sheet className="record-only-wide min-w-0">
        <TranscriptView lines={lines} evidenceLines={evidence} selected={new Set(sel ? [sel.line] : [])} hot={hot}
          onPick={(n) => { const it = byLine(n); if (!it) return; onSelect(it.id, n); setTimeout(() => document.getElementById(`it-${it.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 300); }}
          onHover={(n) => setHover(n === null ? null : byLine(n)?.id ?? null)} />
      </div>}
      <div className="min-w-0">
        {before}
        <ul ref={list} className="slips space-y-3 lg:space-y-0" style={layout ? { height: layout.height } : undefined}>
          {sorted.map((it, i) => (
            <li key={it.id} id={`it-${it.id}`} data-slip={it.id} className={cn("scroll-mt-24", (sel?.id === it.id || hover === it.id) && "z-10", !layout && "lg:mb-3")} style={layout ? { transform: `translateY(${layout.y[it.id] ?? 0}px)` } : undefined}>
              {slip(it, i + 1, (on) => setHover(on ? it.id : null))}
            </li>
          ))}
        </ul>
        {after}
      </div>
      {layout && transcript && <svg aria-hidden className="threads pointer-events-none absolute left-0 top-0 hidden lg:block" width={layout.width} height={layout.total} viewBox={`0 0 ${layout.width} ${layout.total}`}>
        {layout.paths.map((p) => <path key={p.id} d={p.d} pathLength={p.kind === "thread-call" ? undefined : 1} className={cn("thread", p.kind || "thread-new", (sel?.id === p.id || hover === p.id) && "thread-on")} />)}
      </svg>}
    </div>
  );
}
