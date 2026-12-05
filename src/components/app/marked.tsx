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

/** A meeting's actions or decisions, laid out in the margin of its own transcript. */
export function Marked({ m, items, focus, before, after }: { m: Meeting; items: Item[]; focus?: string | null; before?: React.ReactNode; after?: React.ReactNode }) {
  const { s } = useWorkspace();
  const parsed = useMemo(() => parseTranscript(m.transcript), [m.transcript]);
  const people = peopleFor(s, parsed.speakers);
  const today = todayFor(s, m);
  const [sel, setSel] = useState<Sel>(() => { const it = items.find((i) => i.id === focus); return it ? { id: it.id, line: it.evidence[0].line, tick: 1 } : null; });
  const select = (id: string, line: number) => setSel((x) => (x?.id === id && x.line === line && window.innerWidth < 1024 ? null : { id, line, tick: (x?.tick ?? 0) + 1 }));
  return (
    <>
      <Tape lines={parsed.lines} items={m.items} selected={sel?.line} className="no-print mb-5" />
      <Record lines={parsed.lines} items={items} sel={sel} onSelect={select} before={before} after={after}
        slip={(it, n, hover) => <ItemCard item={it} m={m} n={n} people={people} today={today} lines={parsed.lines} active={sel?.id === it.id ? sel.line : null} onEvidence={select} onHover={hover} />} />
    </>
  );
}
