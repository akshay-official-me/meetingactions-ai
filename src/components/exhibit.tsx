"use client";
import { useState } from "react";
import { Avatar } from "@/components/app/parts";
import { Record, type Sel } from "@/components/app/record";
import { Tape } from "@/components/app/tape";
import { IconFlag } from "@/components/kit/icons";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { extractRules } from "@/lib/extract";
import { SAMPLE_DATE, SAMPLE_TRANSCRIPT } from "@/lib/sample";
import { parseTranscript } from "@/lib/transcript";
import { openAmbiguities, type Item } from "@/lib/types";

// Seven lines of the fictional sample meeting, read live by the same rule-based reader the workspace uses.
const ALL = SAMPLE_TRANSCRIPT.split("\n");
const parsed = parseTranscript([3, 4, 9, 10, 11, 13, 14].map((i) => ALL[i]).join("\n"));
const READ = extractRules(parsed, SAMPLE_DATE).filter((i) => i.kind === "action");

function Slip({ it, active, onSelect, onOwner }: { it: Item; active: number | null; onSelect: (line: number) => void; onOwner: (name: string) => void }) {
  const open = openAmbiguities(it);
  const who = open.find((a) => a.field === "owner");
  const e = it.evidence[0];
  return (
    <div className={cn("ticket p-4", active !== null && "!border-foreground/60 ring-4 ring-marker/20")} style={{ ["--bar" as string]: open.length ? "var(--amber)" : "var(--marker)" }}>
      <p className="font-display text-[1.075rem] font-semibold leading-snug tracking-tight">{it.text}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <Avatar name={it.owner} size={26} /><span className={cn("font-medium", !it.owner && "text-amber")}>{it.owner ?? "Nobody named"}</span>
        <span className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", it.due ? "border-border" : "border-dashed border-amber text-amber")}>{it.due ? shortDate(it.due) : "No date"}</span>
      </p>
      {open.map((a) => <p key={a.code} className="mt-2 flex gap-2 rounded-xl bg-amber/10 px-3 py-2 text-[13px] leading-snug text-amber"><IconFlag className="mt-px shrink-0" width={15} height={15} /><span><b>{a.field === "owner" ? "Owner unclear." : "Date unclear."}</b> {a.reason}</span></p>)}
      {who && <div role="group" aria-label={`Name an owner for: ${it.text}`} className="mt-2 flex flex-wrap gap-1.5">{parsed.speakers.slice(0, 3).map((n) => <button key={n} type="button" onClick={() => onOwner(n)} className="min-h-11 rounded-full border border-border bg-paper px-3 text-xs font-semibold hover:border-foreground/60">{n.split(" ")[0]} takes it</button>)}</div>}
      <button type="button" onClick={() => onSelect(e.line)} aria-label={`Show line ${e.line} in the transcript: ${e.quote}`} className="-mx-1.5 mt-1 flex min-h-11 w-[calc(100%+0.75rem)] items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-marker/10">
        <span className="shrink-0 rounded-md bg-marker/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold">L{e.line}</span>
        <span className={cn("min-w-0 font-record text-[0.95rem] italic text-muted-foreground", active === null && "truncate", active !== null && "lg:truncate")}>&ldquo;{e.quote}&rdquo;</span>
      </button>
    </div>
  );
}

export function Exhibit() {
  const [items, setItems] = useState(READ);
  const [sel, setSel] = useState<Sel>(null);
  const select = (id: string, line: number) => setSel((x) => ({ id, line, tick: (x?.tick ?? 0) + 1 }));
  const calls = items.filter((i) => openAmbiguities(i).length).length;
  const changed = items !== READ;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="max-w-md text-sm text-muted-foreground" role="status"><b className="text-foreground">Live, on seven sample lines:</b> {items.length} actions read, {calls ? `${calls} still waiting on a person` : "nothing left vague"}. Pick a highlighted line or name an owner.{changed && <> <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => { setItems(READ); setSel(null); }}>Start over</button></>}</p>
        <Tape lines={parsed.lines} items={items} selected={sel?.line} className="w-full sm:w-80" />
      </div>
      <Record lines={parsed.lines} items={items} sel={sel} onSelect={select}
        slip={(it) => <Slip it={it} active={sel?.id === it.id ? sel.line : null} onSelect={(l) => select(it.id, l)} onOwner={(n) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, owner: n, humanOwner: true } : x)))} />} />
    </div>
  );
}
