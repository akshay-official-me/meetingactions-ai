"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import type { QueuedDraft } from "@/lib/derive";
import { DraftCard } from "./draft-card";
import { Avatar } from "./parts";

const keyOf = (x: QueuedDraft) => `${x.m.id}:${x.d.owner}`;
const STATE = { approved: ["Approved", "bg-ok"], rejected: ["Rejected", "bg-muted-foreground"], pending: ["Waiting", "bg-amber"] } as const;

/** The outbox: every draft in a list, one open at a time. All of them still print. */
export function Drafts({ rows, showMeeting }: { rows: QueuedDraft[]; showMeeting?: boolean }) {
  const [picked, setPicked] = useState("");
  const open = rows.find((x) => keyOf(x) === picked) ?? rows[0];
  if (!open) return null;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-6">
      <div role="group" aria-label="Drafts" className="no-print rail-x -mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-2 lg:sticky lg:top-20 lg:mx-0 lg:max-h-[calc(100dvh-6rem)] lg:flex-col lg:gap-1 lg:self-start lg:overflow-y-auto lg:overflow-x-hidden lg:px-0">
        {rows.map((x) => {
          const on = x === open, [state, dot] = STATE[x.d.status];
          return (
            <button key={keyOf(x)} type="button" aria-pressed={on} onClick={() => setPicked(keyOf(x))}
              className={cn("flex min-h-16 w-60 shrink-0 items-center gap-3 rounded-2xl border px-3 py-2 text-left lg:w-full", on ? "border-foreground/60 bg-paper shadow-[var(--lift)]" : "border-border hover:bg-card lg:border-transparent")}>
              <Avatar name={x.d.owner} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold leading-snug">{x.d.owner}</span>
                <span className="block break-words text-xs leading-snug text-muted-foreground">{showMeeting ? `${shortDate(x.m.date)} · ${x.m.title}` : `${x.d.itemIds.length} action${x.d.itemIds.length === 1 ? "" : "s"}`}</span>
                <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground"><i aria-hidden className={cn("h-2 w-2 rounded-full", x.d.blockers.length ? "bg-marker" : dot)} />{x.d.blockers.length ? "Blocked" : state}</span>
              </span>
            </button>
          );
        })}
      </div>
      <ul className="min-w-0">{rows.map((x) => <DraftCard key={keyOf(x)} m={x.m} d={x.d} showMeeting={showMeeting} hidden={x !== open} />)}</ul>
    </div>
  );
}
