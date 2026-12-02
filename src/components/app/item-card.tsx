"use client";
import { useEffect, useRef, useState } from "react";
import { IconFlag, IconQuote } from "@/components/kit/icons";
import { Button, Chip, fieldCls } from "@/components/kit/ui";
import { removeItem, setDone, setDue, setOwner, setText } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate, parseIso, isIso } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { statusOf } from "@/lib/derive";
import { strength } from "@/lib/read";
import { openAmbiguities, type Item, type Meeting } from "@/lib/types";
import { StatusChip } from "./parts";
import { useAct, useWorkspace } from "./workspace";

/** A date box that only saves complete, believable dates, so half-typed years never overwrite anything. */
export function DateInput({ value, onCommit, id, className, disabled, ...rest }: { value: string; onCommit: (v: string) => void; id: string; className?: string; disabled?: boolean; "aria-describedby"?: string }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setText(value); }
  return <input {...rest} id={id} type="date" disabled={disabled} value={text} className={className}
    onChange={(e) => { const v = e.target.value; setText(v); if (v !== value && isIso(v) && new Date(parseIso(v)).getUTCFullYear() >= 2000) onCommit(v); }}
    onBlur={() => setText(value)} />;
}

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
    <div className="mt-2">
      <label className="kicker block" htmlFor={`w-${item.id}`}>Task wording</label>
      <textarea id={`w-${item.id}`} autoFocus rows={2} maxLength={300} value={text} onChange={(e) => { setValue(e.target.value); latest.current = e.target.value; }} onBlur={() => commit.current()} className={cn(fieldCls, "mt-1")} />
      <div className="mt-2 flex flex-wrap items-center gap-2"><Button variant="outline" onClick={onDone}>Done editing</Button>{text.length >= 300 && <span role="alert" className="text-xs text-amber">At the 300-character limit: anything past it was not added.</span>}{!text.trim() && <span role="alert" className="text-xs text-amber">Empty wording is not saved.</span>}</div>
    </div>
  );
}

export function ItemCard({ item, m, n, people, today, lineTime, active, onEvidence }: { item: Item; m: Meeting; n: number; people: string[]; today: string; lineTime: (line: number) => string | undefined; active: boolean; onEvidence: (id: string, line: number) => void }) {
  const { s } = useWorkspace();
  const act = useAct();
  const [editing, setEditing] = useState(false);
  const locked = !allowed(s, "edit") || m.archived;
  const open = openAmbiguities(item);
  const isAction = item.kind === "action";
  const ref = { m: m.id, i: item.id };
  const bar = !isAction ? "var(--marker)" : item.done ? "var(--ok)" : open.length ? "var(--amber)" : "var(--foreground)";
  const idp = `it-${item.id}`;
  const firm = strength(item);
  return (
    <li id={idp} className={cn("ticket p-4 pl-5", active && "ring-2 ring-ring/60")} style={{ ["--bar" as string]: bar }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="kicker">{isAction ? "Action" : "Decision"} {String(n).padStart(2, "0")}</span>
        {isAction && <StatusChip status={statusOf(item, today)} />}
        <Chip tone={firm.level === 1 ? "amber" : "plain"}><span className="sr-only">Evidence strength: </span>{firm.label}</Chip>
      </div>
      {editing && !locked ? <Wording item={item} meeting={m.id} onDone={() => setEditing(false)} /> : <p className={cn("mt-2 break-words font-display text-lg font-semibold leading-snug tracking-tight", item.done && "line-through decoration-ok decoration-2")}>{item.text}</p>}

      {isAction && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor={`${idp}-o`} className="kicker block">Owner</label>
            <select id={`${idp}-o`} disabled={locked} value={item.owner ?? ""} onChange={(e) => act((x) => setOwner(x, ref, e.target.value || null), "Owner saved", true)} className={cn(fieldCls, "mt-1", !item.owner && "border-amber text-amber")}>
              <option value="">Not assigned</option>
              {[...new Set([...people, ...(item.owner ? [item.owner] : [])])].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            {item.humanOwner && <p className="mt-1 text-xs text-muted-foreground">Set by a person</p>}
          </div>
          <div className="min-w-0">
            <label htmlFor={`${idp}-d`} className="kicker block">Due</label>
            <div className="mt-1 flex gap-2">
              <DateInput id={`${idp}-d`} disabled={locked} value={item.due ?? ""} onCommit={(v) => act((x) => setDue(x, ref, v), "Due date saved", true)} className={cn(fieldCls, "min-w-0 flex-1", !item.due && "border-amber")} />
              {item.due && !locked && <Button variant="ghost" onClick={() => act((x) => setDue(x, ref, null), "Due date removed", true)} aria-label={`Clear due date: ${item.text}`}>Clear</Button>}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {item.due ? <>{formatDate(item.due)}{item.humanDue ? ", set by a person" : item.dueText ? <>, read from &ldquo;{item.dueText}&rdquo;</> : ""}{item.dueNote && !item.humanDue ? `. ${item.dueNote[0].toUpperCase() + item.dueNote.slice(1)}.` : ""}</> : item.humanDue ? "No due date, confirmed by a person" : "No date set"}
            </p>
          </div>
        </div>
      )}

      {open.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Open questions">
          {open.map((a) => (
            <li key={a.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber">
              <span className="flex min-w-0 flex-1 basis-48 gap-2"><IconFlag className="mt-0.5 shrink-0" width={16} height={16} /><span><b className="font-semibold">{a.field === "owner" ? "Owner unclear." : "Date unclear."}</b> {a.reason}</span></span>
              {!locked && a.field === "due" && !item.due && <Button variant="outline" className="text-xs" onClick={() => act((x) => setDue(x, ref, null), "Marked as no due date", true)}>No due date needed</Button>}
              {!locked && a.field === "due" && item.due && <Button variant="outline" className="text-xs" onClick={() => act((x) => setDue(x, ref, item.due), "Date confirmed", true)}>Confirm this date</Button>}
              {!locked && a.field === "owner" && item.owner && <Button variant="outline" className="text-xs" onClick={() => act((x) => setOwner(x, ref, item.owner), "Owner confirmed", true)}>Confirm {item.owner}</Button>}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-3 space-y-1.5" aria-label="Evidence from the transcript">
        {item.evidence.map((e) => (
          <li key={e.line}>
            <button type="button" onClick={() => onEvidence(item.id, e.line)} className="group flex min-h-11 w-full items-start gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left text-sm hover:border-border hover:bg-muted" aria-label={`Show line ${e.line} in the transcript: ${e.quote}`}>
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-marker/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground"><IconQuote width={12} height={12} />L{e.line}{lineTime(e.line) ? ` ${lineTime(e.line)}` : ""}</span>
              <span className="min-w-0 break-words italic text-muted-foreground group-hover:text-foreground">&ldquo;{e.quote}&rdquo;</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 break-words font-mono text-[11px] text-muted-foreground">Why this was picked: {item.rule}</p>
      {!locked && (
        <div className="no-print mt-2 flex flex-wrap gap-2 border-t border-border pt-2">
          {isAction && <label className="flex min-h-11 cursor-pointer items-center gap-2 pr-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={!!item.done} onChange={(e) => act((x) => setDone(x, ref, e.target.checked), e.target.checked ? "Marked done" : "Reopened", true)} />Done</label>}
          {!editing && <Button variant="ghost" onClick={() => setEditing(true)}>Edit wording</Button>}
          <Button variant="ghost" onClick={() => act((x) => removeItem(x, ref), "Item removed", true)}>Remove</Button>
        </div>
      )}
    </li>
  );
}
