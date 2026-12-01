"use client";
import { formatDate } from "@/lib/dates";
import { openAmbiguities, type Item } from "@/lib/types";
import { actions } from "@/lib/workspace";
import { cn } from "@/lib/cn";
import { IconFlag, IconQuote } from "./kit/icons";
import { Button, Chip, fieldCls } from "./kit/ui";

export function ItemCard({ item, n, speakers, lineTime, active, onEvidence }: { item: Item; n: number; speakers: string[]; lineTime: (line: number) => string | undefined; active: boolean; onEvidence: (id: string, line: number) => void }) {
  const open = openAmbiguities(item);
  const isAction = item.kind === "action";
  const bar = !isAction ? "var(--marker)" : open.length ? "var(--amber)" : "var(--foreground)";
  const idp = `it-${item.id}`;
  return (
    <li className={cn("ticket rise p-4 pl-5", active && "ring-2 ring-ring/60")} style={{ ["--bar" as string]: bar, animationDelay: `${Math.min(n, 8) * 40}ms` }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="kicker">{isAction ? "Action" : "Decision"} {String(n).padStart(2, "0")}</span>
        {isAction && (open.length ? <Chip tone="amber"><IconFlag width={12} height={12} />Needs your call</Chip> : <Chip tone="ok">Ready</Chip>)}
      </div>
      <p id={`${idp}-t`} className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight">{item.text}</p>

      {isAction && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${idp}-o`} className="kicker block">Owner</label>
            <select id={`${idp}-o`} value={item.owner ?? ""} onChange={(e) => actions.setOwner(item.id, e.target.value || null)} className={cn(fieldCls, "mt-1", !item.owner && "border-amber text-amber")} aria-describedby={`${idp}-f`}>
              <option value="">Not assigned</option>
              {speakers.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {item.humanOwner && <p className="mt-1 text-xs text-muted-foreground">Set by you</p>}
          </div>
          <div>
            <label htmlFor={`${idp}-d`} className="kicker block">Due</label>
            <input id={`${idp}-d`} type="date" value={item.due ?? ""} onChange={(e) => actions.setDue(item.id, e.target.value || null)} className={cn(fieldCls, "mt-1", !item.due && "border-amber")} aria-describedby={`${idp}-f`} />
            <p className="mt-1 text-xs text-muted-foreground">
              {item.due ? <>{formatDate(item.due)}{item.humanDue ? ", set by you" : item.dueText ? <>, read from &ldquo;{item.dueText}&rdquo;</> : ""}{item.dueNote && !item.humanDue ? `. ${item.dueNote[0].toUpperCase() + item.dueNote.slice(1)}.` : ""}</> : item.humanDue ? "No due date, confirmed by you" : "No date set"}
            </p>
          </div>
        </div>
      )}

      {open.length > 0 && (
        <ul id={`${idp}-f`} className="mt-3 space-y-2" aria-label="Open questions">
          {open.map((a) => (
            <li key={a.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber">
              <span className="flex min-w-0 flex-1 gap-2"><IconFlag className="mt-0.5 shrink-0" width={16} height={16} /><span><b className="font-semibold">{a.field === "owner" ? "Owner unclear." : "Date unclear."}</b> {a.reason}</span></span>
              {a.code === "due-missing" && <Button variant="outline" className="min-h-11 text-xs" onClick={() => actions.setDue(item.id, null)}>No due date needed</Button>}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-3 space-y-1.5" aria-label="Evidence from the transcript">
        {item.evidence.map((e) => (
          <li key={e.line}>
            <button type="button" onClick={() => onEvidence(item.id, e.line)} className="group flex min-h-11 w-full items-start gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left text-sm hover:border-border hover:bg-muted" aria-label={`Show line ${e.line} in the transcript: ${e.quote}`}>
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-marker/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground"><IconQuote width={12} height={12} />L{e.line}{lineTime(e.line) ? ` ${lineTime(e.line)}` : ""}</span>
              <span className="min-w-0 italic text-muted-foreground group-hover:text-foreground">&ldquo;{e.quote}&rdquo;</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">Why this was picked: {item.rule}</p>
    </li>
  );
}
