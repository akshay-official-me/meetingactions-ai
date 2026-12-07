"use client";
import { useMemo, useState } from "react";
import { peopleFor } from "@/lib/derive";
import { todayFor } from "@/lib/db";
import { parseTranscript } from "@/lib/transcript";
import type { Item, Meeting } from "@/lib/types";
import { ItemCard } from "./item-card";
import { Record, type Sel } from "./record";
import { Tape } from "./tape";
import { useWorkspace } from "./workspace";

/** A meeting's actions or decisions, listed beside its own transcript. One is open at a time. */
export function Marked({ m, items, focus, before, after }: { m: Meeting; items: Item[]; focus?: string | null; before?: React.ReactNode; after?: React.ReactNode }) {
  const { s } = useWorkspace();
  const parsed = useMemo(() => parseTranscript(m.transcript), [m.transcript]);
  const people = peopleFor(s, parsed.speakers);
  const today = todayFor(s, m);
  // A linked item opens itself; otherwise wide screens open the first one so the two halves are joined on arrival.
  const [sel, setSel] = useState<Sel>(() => {
    const asked = items.find((i) => i.id === focus);
    const first = typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches ? [...items].sort((a, b) => a.evidence[0].line - b.evidence[0].line)[0] : undefined;
    const it = asked ?? first;
    return it ? { id: it.id, line: it.evidence[0].line, tick: asked ? 1 : 0 } : null;
  });
  const select = (id: string, line: number) => setSel((x) => ({ id, line: x?.id === id && x.line === line && window.innerWidth < 1024 ? 0 : line, tick: (x?.tick ?? 0) + 1 }));
  const toggle = (it: Item) => setSel((x) => (x?.id === it.id ? null : { id: it.id, line: it.evidence[0].line, tick: (x?.tick ?? 0) + 1 }));
  return (
    <>
      <Tape lines={parsed.lines} items={m.items} selected={sel?.line} className="no-print mb-4" />
      <Record lines={parsed.lines} items={items} sel={sel} onSelect={select} before={before} after={after}
        slip={(it, n, hover) => <ItemCard item={it} m={m} n={n} people={people} today={today} lines={parsed.lines} open={sel?.id === it.id} active={sel?.id === it.id ? sel.line : null} onToggle={() => toggle(it)} onEvidence={select} onHover={hover} />} />
    </>
  );
}
