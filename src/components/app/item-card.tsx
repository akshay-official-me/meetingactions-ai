"use client";
import { useEffect, useRef, useState } from "react";
import { IconCheck, IconFlag, IconTrash } from "@/components/kit/icons";
import { Button, fieldCls } from "@/components/kit/ui";
import { removeItem, setDone, setDue, setOwner, setText } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { statusOf } from "@/lib/derive";
import { strength } from "@/lib/read";
import type { Line } from "@/lib/transcript";
import { openAmbiguities, type Item, type Meeting } from "@/lib/types";
import { DatePicker } from "./date-picker";
import { Avatar, StatusChip } from "./parts";
import { useAct, useWorkspace } from "./workspace";

/** Rewording is saved when the box loses focus or the page goes away, so typed text is not lost. */
function Wording({ item, meeting, onDone }: { item: Item; meeting: string; onDone: () => void }) {
  const act = useAct();
  const [text, setValue] = useState(item.text);
  const latest = useRef(item.text);
  const saved = useRef(item.text);
  const commit = useRef(() => {});
  useEffect(() => {
    commit.current = () => {
      const t = latest.current.trim();
      if (t && t !== saved.current) { saved.current = t; act((s) => setText(s, { m: meeting, i: item.id }, t), "Wording saved", true); }
    };
  });
  useEffect(() => {
    const leave = () => commit.current();
    window.addEventListener("pagehide", leave);
    return () => { window.removeEventListener("pagehide", leave); leave(); };
  }, []);
  return (
    <div className="min-w-0 flex-1">
      <label className="kicker block" htmlFor={`w-${item.id}`}>Task wording</label>
      <textarea id={`w-${item.id}`} autoFocus rows={3} maxLength={300} value={text} onChange={(e) => { setValue(e.target.value); latest.current = e.target.value; }} onBlur={() => commit.current()} className={cn(fieldCls, "mt-1")} />
      <div className="mt-2 flex flex-wrap items-center gap-2"><Button variant="outline" onClick={onDone}>Done editing</Button>{text.length >= 300 && <span role="alert" className="text-xs text-amber">At the 300-character limit: anything past it was not added.</span>}{!text.trim() && <span role="alert" className="text-xs text-amber">Empty wording is not saved.</span>}</div>
    </div>
  );
}

const iconBtn = "no-print inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground";
const ask = "min-h-11 rounded-full border border-amber/60 bg-paper px-3.5 text-xs font-semibold text-amber hover:border-amber";

/** One row in the list: what, who and when at a glance. Opening it shows the controls, open questions and its lines. */
export function ItemCard({ item, m, n, people, today, lines, open: expanded, active, onToggle, onEvidence, onHover }: { item: Item; m: Meeting; n: number; people: string[]; today: string; lines: Line[]; open: boolean; active: number | null; onToggle: () => void; onEvidence: (id: string, line: number) => void; onHover?: (on: boolean) => void }) {
  const { s } = useWorkspace();
  const act = useAct();
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  const locked = !allowed(s, "edit") || m.archived;
  const open = openAmbiguities(item);
  const isAction = item.kind === "action";
  const ref = { m: m.id, i: item.id };
  const idp = `it-${item.id}`;
  const status = statusOf(item, today);
  const firm = strength(item);
  const lineOf = (k: number) => lines[k - 1];
  const asking = isAction && !item.done && open.length > 0;
  const unclear = open.some((a) => a.field === "owner") ? (open.some((a) => a.field === "due") ? "Owner and date unclear" : "Owner unclear") : "Date unclear";
  const where = item.evidence.map((e) => `L${e.line}`).join(", ");
  return (
    <div onMouseEnter={() => onHover?.(true)} onMouseLeave={() => onHover?.(false)} data-open={expanded || undefined} className={cn("ticket rise px-3.5 sm:px-4", expanded ? "!border-foreground/60 pb-1 pt-3 ring-4 ring-marker/20" : "py-2 hover:!border-foreground/40")} style={{ ["--bar" as string]: !isAction ? "var(--foreground)" : item.done ? "var(--ok)" : open.length ? "var(--amber)" : "var(--marker)", animationDelay: `${Math.min(n * 30, 300)}ms` }}>
      <div className="flex items-start gap-1">
        {isAction && (
          <label className="relative -ml-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
            <input type="checkbox" aria-label="Done" disabled={locked} checked={!!item.done} onChange={(e) => act((x) => setDone(x, ref, e.target.checked), e.target.checked ? "Marked done" : "Reopened", true)} className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
            <span aria-hidden className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring", item.done ? "border-ok bg-ok text-background" : "border-foreground/35 text-transparent hover:text-foreground/40")}><IconCheck width={14} height={14} strokeWidth={2.6} /></span>
          </label>
        )}
        <button type="button" data-toggle aria-expanded={expanded} aria-controls={`${idp}-body`} onClick={onToggle} className="flex min-h-11 min-w-0 flex-1 items-start gap-2 text-left">
          <span className="min-w-0 flex-1 py-1.5">
            <span className={cn("block break-words font-display font-semibold leading-snug tracking-tight", expanded ? "text-[1.1rem]" : "text-base", item.done && "text-muted-foreground line-through decoration-ok")}><span className="sr-only">{isAction ? "Action" : "Decision"} {n}: </span>{item.text}</span>
            <span className={cn("mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground print:hidden", expanded && "hidden")}>
              {isAction && <><span className={cn("font-medium", item.owner ? "text-foreground" : "text-amber")}>{item.owner ?? "Nobody named"}</span><span aria-hidden>·</span><span className={cn(!item.due && "text-amber")}>{item.due ? shortDate(item.due) : "No date"}</span></>}
              {asking && <span className="inline-flex items-center gap-1 rounded-full bg-amber/10 px-2 py-0.5 font-semibold text-amber"><IconFlag width={12} height={12} />{unclear}</span>}
              {isAction && (status === "overdue" || status === "due soon") && <StatusChip status={status} />}
              <span className="ml-auto whitespace-nowrap font-mono text-[10px]">{where}</span>
            </span>
            {!expanded && <span className="mt-1.5 block font-record text-[0.95rem] italic leading-snug text-muted-foreground lg:hidden print:hidden"><span className="mk">&ldquo;{item.evidence[0].quote}&rdquo;</span></span>}
          </span>
          <svg aria-hidden width="14" height="14" viewBox="0 0 10 10" className={cn("no-print mt-3 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 3.500l3 3 3-3" /></svg>
        </button>
      </div>

      <div id={`${idp}-body`} className={cn(!expanded && "hidden print:block")}>
        {editing && !locked && <div className="mt-2 flex"><Wording item={item} meeting={m.id} onDone={() => setEditing(false)} /></div>}
        {isAction && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="relative inline-flex min-w-0 items-center">
              <Avatar name={item.owner} size={26} className="pointer-events-none absolute left-2.5" />
              <label htmlFor={`${idp}-o`} className="sr-only">Owner</label>
              <select id={`${idp}-o`} disabled={locked} value={item.owner ?? ""} onChange={(e) => act((x) => setOwner(x, ref, e.target.value || null), "Owner saved", true)}
                className={cn("min-h-11 max-w-[10.5rem] cursor-pointer appearance-none truncate rounded-full border pl-11 pr-7 text-[13px] font-medium sm:max-w-full sm:text-sm disabled:cursor-not-allowed disabled:opacity-70", item.owner ? "border-border bg-paper hover:border-foreground/60" : "border-dashed border-amber bg-amber/10 text-amber")}>
                <option value="">Not assigned</option>
                {[...new Set([...people, ...(item.owner ? [item.owner] : [])])].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" className="pointer-events-none absolute right-3" fill="none" stroke="currentColor" strokeWidth="1.500"><path d="M2 3.500l3 3 3-3" /></svg>
            </div>
            <DatePicker className="!px-3" label="Due date" value={item.due ?? ""} from={m.date} disabled={locked} clearable empty={item.humanDue ? "No due date" : "No date"} onCommit={(v) => act((x) => setDue(x, ref, v || null), v ? "Due date saved" : "Due date removed", true)} />
            {(status === "overdue" || status === "due soon") && <StatusChip status={status} />}
          </div>
        )}
        {(item.humanDue || item.humanOwner) && <p className="mt-1.5 text-xs text-muted-foreground">{item.humanDue ? (item.due ? "Date set by a person" : "No due date, confirmed by a person") : "Owner set by a person"}</p>}

        {open.length > 0 && !item.done && (
          <ul className="mt-2.5 space-y-2" aria-label="Open questions">
            {open.map((a) => (
              <li key={a.code} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-amber/10 px-3 py-2 text-[13px] leading-snug text-amber">
                <span className="flex min-w-0 flex-1 basis-44 gap-2"><IconFlag className="mt-px shrink-0" width={15} height={15} /><span><b className="font-semibold">{a.field === "owner" ? "Owner unclear." : "Date unclear."}</b> {a.reason}</span></span>
                {!locked && a.field === "due" && <button type="button" className={ask} onClick={() => act((x) => setDue(x, ref, item.due), item.due ? "Date confirmed" : "Marked as no due date", true)}>{item.due ? `Keep ${shortDate(item.due)}` : "No date needed"}</button>}
                {!locked && a.field === "owner" && item.owner && <button type="button" className={ask} onClick={() => act((x) => setOwner(x, ref, item.owner), "Owner confirmed", true)}>Keep {item.owner.split(" ")[0]}</button>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-1 border-t border-border/70 pt-1">
          <ul className="w-full min-w-0 lg:flex lg:w-auto lg:gap-1" aria-label="Evidence from the transcript">
            {item.evidence.map((e) => (
              <li key={e.line} className="min-w-0">
                <button type="button" title={e.quote} aria-expanded={active === e.line} onClick={() => onEvidence(item.id, e.line)} className="group -mx-1.5 flex min-h-11 w-[calc(100%+0.75rem)] min-w-11 items-start gap-2.5 rounded-lg px-1.5 py-2.5 text-left hover:bg-marker/10 lg:mx-0 lg:w-auto lg:items-center lg:px-0.5 lg:py-1" aria-label={`Show line ${e.line} in the transcript: ${e.quote}`}>
                  <span className={cn("shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold", active === e.line ? "bg-marker text-[#14040b]" : "bg-marker/20")}>L{e.line}{lineOf(e.line)?.time ? ` · ${lineOf(e.line)!.time!.replace(/^00:/, "")}` : ""}</span>
                  <span className={cn("min-w-0 break-words font-record text-[0.95rem] italic leading-snug text-muted-foreground group-hover:text-foreground lg:hidden print:inline", active === e.line && "hidden")}>&ldquo;{e.quote}&rdquo;</span>
                </button>
                {active === e.line && lineOf(e.line) && (
                  <div className="rise mb-2 rounded-xl border border-border bg-paper py-1 lg:hidden">
                    {[e.line - 1, e.line, e.line + 1].map((k) => lineOf(k) && <p key={k} className={cn("px-3 py-1 font-record text-[0.95rem] leading-snug", k === e.line ? "bg-marker/15" : "text-muted-foreground")}><b className="mr-1.5 font-sans text-xs">{lineOf(k)!.speaker}</b>{lineOf(k)!.text}</p>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="no-print flex w-full items-center lg:ml-auto lg:w-auto">
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mr-auto inline-flex min-h-11 min-w-11 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground lg:mr-1"><span aria-hidden className="inline-flex gap-0.5">{[1, 2, 3].map((k) => <i key={k} className={cn("h-3 w-1 rounded-sm", k <= firm.level ? (firm.level === 1 ? "bg-amber" : "bg-foreground") : "bg-border")} />)}</span><span className="sr-only">Evidence strength: </span>{firm.level === 1 ? "Open question" : firm.label}<span aria-hidden>{more ? "−" : "+"}</span></button>
            {!locked && !editing && <button type="button" aria-label="Edit wording" onClick={() => setEditing(true)} className={iconBtn}><svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.5 2.5l3 3-8 8H2.5v-3zM9 4l3 3" /></svg></button>}
            {!locked && <button type="button" aria-label="Remove" onClick={() => act((x) => removeItem(x, ref), "Item removed", true)} className={cn(iconBtn, "-mr-2")}><IconTrash width={16} height={16} /></button>}
          </div>
        </div>
        {more && <p className="mb-2.5 break-words text-xs leading-relaxed text-muted-foreground">Picked because: {item.rule}.{item.dueText ? ` Date read from “${item.dueText}”.` : ""}{item.dueNote && !item.humanDue ? ` ${item.dueNote[0].toUpperCase() + item.dueNote.slice(1)}.` : ""}</p>}
      </div>
    </div>
  );
}
