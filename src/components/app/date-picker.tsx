"use client";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/kit/icons";
import { Button, Dialog } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { formatDate, isIso, parseIso, shortDate, toIso } from "@/lib/dates";
import { SAMPLE_DATE } from "@/lib/sample";

const DAY = 86_400_000;
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const addMonths = (t: number, n: number) => { const d = new Date(t); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).getUTCDate(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, Math.min(d.getUTCDate(), last)); };

/** A date as people say it ("Thu 3 Dec"), with a calendar that only ever produces one whole, believable day. */
export function DatePicker({ value, onCommit, label, from, disabled, empty = "Pick a date", className, clearable, id, "aria-describedby": describedBy }: { value: string; onCommit: (v: string) => void; label: string; from?: string; disabled?: boolean; empty?: string; className?: string; clearable?: boolean; id?: string; "aria-describedby"?: string }) {
  const [open, setOpen] = useState(false);
  const anchor = value || from || SAMPLE_DATE;
  const [cursor, setCursor] = useState(() => parseIso(anchor));
  const grid = useRef<HTMLDivElement>(null);
  const head = useId();
  const show = () => { setCursor(parseIso(anchor)); setOpen(true); };
  const pick = (iso: string) => { setOpen(false); if (iso !== value) onCommit(iso); };
  const d = new Date(cursor);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const move = (t: number) => { setCursor(t); setTimeout(() => grid.current?.querySelector<HTMLElement>(`[data-iso="${toIso(t)}"]`)?.focus(), 0); };
  const keys = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step) { e.preventDefault(); move(cursor + step[e.key] * DAY); }
    else if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); move(addMonths(cursor, e.key === "PageUp" ? -1 : 1)); }
  };
  const base = from && isIso(from) ? parseIso(from) : null;
  const dow = base === null ? 0 : new Date(base).getUTCDay();
  const quick = base === null ? [] : [["That day", base], ["That Friday", base + (((5 - dow + 7) % 7) || 7) * DAY], ["Next Monday", base + (((1 - dow + 7) % 7) || 7) * DAY], ["A week on", base + 7 * DAY]] as const;
  const nav = "inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted";
  return (
    <>
      <button type="button" id={id} disabled={disabled} onClick={show} aria-haspopup="dialog" aria-describedby={describedBy} aria-label={`${label}: ${value ? formatDate(value) : "not set"}`} data-date={value}
        className={cn("inline-flex min-h-11 min-w-11 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60", value ? "border-border bg-paper hover:border-foreground/60" : "border-dashed border-amber bg-amber/10 text-amber", className)}>
        <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="2" y="3" width="12" height="11" rx="2.5" /><path d="M2 6.500h12M5.500 1.500v3M10.500 1.500v3" /></svg>
        {value ? shortDate(value) : empty}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={label}>
        {quick.length > 0 && <div className="mb-3 flex flex-wrap gap-1.5">{quick.map(([l, t]) => <button key={l} type="button" onClick={() => pick(toIso(t))} className="min-h-11 rounded-full border border-border px-3 text-xs font-medium hover:border-foreground/60 hover:bg-muted">{l} <span className="text-muted-foreground">{shortDate(toIso(t))}</span></button>)}</div>}
        <div className="flex items-center justify-between">
          <button type="button" className={nav} aria-label="Previous month" onClick={() => setCursor(addMonths(cursor, -1))}><Icon name="chevron" className="rotate-180" /></button>
          <p id={head} className="font-display text-lg font-semibold" aria-live="polite">{MONTH.format(cursor)}</p>
          <button type="button" className={nav} aria-label="Next month" onClick={() => setCursor(addMonths(cursor, 1))}><Icon name="chevron" /></button>
        </div>
        <div className="grid grid-cols-7 text-center font-mono text-[11px] text-muted-foreground" aria-hidden>{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => <span key={x} className="py-1">{x}</span>)}</div>
        <div ref={grid} role="group" aria-labelledby={head} onKeyDown={keys} className="-mx-2 grid grid-cols-7">
          {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const t = first + i * DAY, iso = toIso(t), on = iso === value;
            return <button key={iso} type="button" data-iso={iso} tabIndex={t === cursor ? 0 : -1} aria-pressed={on} aria-label={`${formatDate(iso)}${iso === from ? ", meeting day" : ""}`} onClick={() => pick(iso)}
              className={cn("relative mx-auto flex h-11 w-full min-w-11 items-center justify-center rounded-full text-sm tabular-nums", on ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-marker/20", i % 7 === 5 && "")}>{i + 1}{iso === from && <span aria-hidden className="absolute bottom-1.5 h-1 w-4 rounded-full bg-marker" />}</button>;
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{from ? <><span aria-hidden className="mr-1.5 inline-block h-1 w-4 rounded-full bg-marker align-middle" />Meeting day</> : ""}</span>
          {clearable && value && <Button variant="ghost" onClick={() => pick("")}>Clear date</Button>}
        </div>
      </Dialog>
    </>
  );
}
