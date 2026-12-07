"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Line } from "@/lib/transcript";
import { openAmbiguities, type Item } from "@/lib/types";
import { TranscriptView } from "./transcript-view";

export type Sel = { id: string; line: number; tick: number } | null;
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
const wide = () => window.matchMedia("(min-width: 1024px)").matches;
const glide = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/**
 * The signature layout: the transcript stays put on the left while a short list of what was taken from it runs
 * on the right. One item is open at a time, its line is brought into view and a single thread joins the two.
 * On narrow screens the list stands alone: each row carries its quote, and the open one shows its lines in place.
 */
export function Record({ lines, items, sel, onSelect, slip, before, after }: {
  lines: Line[]; items: Item[]; sel: Sel; onSelect: (id: string, line: number) => void;
  slip: (it: Item, n: number, hover: (on: boolean) => void) => ReactNode; before?: ReactNode; after?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const thread = useRef<SVGPathElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const sorted = [...items].sort((a, b) => a.evidence[0].line - b.evidence[0].line);
  const current = sorted.find((i) => i.id === sel?.id);
  const lineNo = current ? sel!.line || current.evidence[0].line : 0;

  // The thread is written straight to the DOM: it has to follow two independent scroll positions.
  const draw = useCallback(() => {
    const box = root.current, path = thread.current;
    if (!box || !path) return;
    const pane = box.querySelector<HTMLElement>("[data-sheet] > .sheet");
    const card = path.dataset.item ? box.querySelector<HTMLElement>(`[data-slip="${path.dataset.item}"]`) : null;
    const line = pane?.querySelector<HTMLElement>(`[data-line="${path.dataset.at}"]`);
    if (!pane || !card || !line || !wide()) return path.setAttribute("d", "");
    const base = box.getBoundingClientRect(), p = pane.getBoundingClientRect(), l = line.getBoundingClientRect(), c = card.getBoundingClientRect();
    const y1 = Math.min(Math.max(l.top + Math.min(l.height / 2, 30), p.top + 14), p.bottom - 14) - base.top;
    const y2 = c.top - base.top + 30;
    const x1 = p.right - base.left - 1, x2 = c.left - base.left, bend = (x2 - x1) * 0.6;
    path.setAttribute("d", `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
  }, []);

  useIso(() => { draw(); });
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
    const ro = new ResizeObserver(later);
    ro.observe(box);
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    box.addEventListener("scroll", later, { passive: true, capture: true });
    box.addEventListener("animationend", later);
    document.fonts?.ready.then(later);
    return () => {
      cancelAnimationFrame(frame); ro.disconnect();
      window.removeEventListener("scroll", later); window.removeEventListener("resize", later);
      box.removeEventListener("scroll", later, { capture: true }); box.removeEventListener("animationend", later);
    };
  }, [draw]);

  // Opening an item brings its line into view inside the transcript, without moving the page.
  useEffect(() => {
    const box = root.current;
    if (!box || !sel) return;
    const t = setTimeout(() => {
      const card = box.querySelector<HTMLElement>(`[data-slip="${sel.id}"]`);
      if (card && sel.tick > 0 && card.getBoundingClientRect().top < 70) card.scrollIntoView({ block: "start", behavior: glide() });
      const pane = box.querySelector<HTMLElement>("[data-sheet] > .sheet");
      const line = pane?.querySelector<HTMLElement>(`[data-line="${lineNo}"]`);
      if (!pane || !line || !wide()) return;
      const p = pane.getBoundingClientRect(), l = line.getBoundingClientRect();
      const top = Math.max(p.top, 70), bottom = Math.min(p.bottom, window.innerHeight);
      if (l.top < top + 6 || l.bottom > bottom - 6) pane.scrollBy({ top: l.top - top - Math.max(0, bottom - top) * 0.25, behavior: glide() });
    }, 40);
    return () => clearTimeout(t);
  }, [sel, lineNo]);

  const evidence = new Set(items.flatMap((i) => i.evidence.map((e) => e.line)));
  const byLine = (n: number) => sorted.find((i) => i.evidence.some((e) => e.line === n));
  const hot = new Set(sorted.find((i) => i.id === hover)?.evidence.map((e) => e.line) ?? []);
  return (
    <div ref={root} className="record">
      <div data-sheet className="record-only-wide min-w-0">
        <TranscriptView lines={lines} evidenceLines={evidence} selected={new Set(lineNo ? [lineNo] : [])} hot={hot}
          onPick={(n) => { const it = byLine(n); if (!it) return; onSelect(it.id, n); setTimeout(() => document.getElementById(`it-${it.id}`)?.scrollIntoView({ block: "nearest", behavior: glide() }), 120); }}
          onHover={(n) => setHover(n === null ? null : byLine(n)?.id ?? null)} />
      </div>
      <div className="min-w-0">
        {before}
        <ul className="slips space-y-2">
          {sorted.map((it, i) => (
            <li key={it.id} id={`it-${it.id}`} data-slip={it.id} className="scroll-mt-24">
              {slip(it, i + 1, (on) => setHover(on ? it.id : null))}
            </li>
          ))}
        </ul>
        {after}
      </div>
      <svg aria-hidden className="threads pointer-events-none absolute left-0 top-0 hidden h-full w-full overflow-visible lg:block">
        <path key={current?.id ?? "none"} ref={thread} data-item={current?.id} data-at={lineNo || undefined}
          className={cn("thread thread-on", current?.done ? "thread-done" : current && openAmbiguities(current).length ? "thread-call" : "thread-new")} pathLength={current && !current.done && openAmbiguities(current).length ? undefined : 1} />
      </svg>
    </div>
  );
}
