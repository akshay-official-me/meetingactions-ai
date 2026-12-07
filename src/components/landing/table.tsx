"use client";
import { useState } from "react";
import { initials } from "@/components/app/parts";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { openAmbiguities, type Item } from "@/lib/types";
import { clock, first, PEOPLE, type Picks } from "./demo";

const NOBODY = "";
const TOP = PEOPLE.slice(0, 3);
const BOTTOM = [...PEOPLE.slice(3), NOBODY];

function Chair({ name, count, on, flip, onPick }: { name: string; count: number; on: boolean; flip?: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`${name || "Nobody"}: ${count} ${count === 1 ? "action" : "actions"}`} onClick={onPick} className={cn("group flex min-w-0 flex-1 items-center gap-1 pb-1 pt-1", flip ? "flex-col-reverse" : "flex-col")}>
      <span className="max-w-full text-xs font-semibold sm:text-sm">{name ? first(name) : "Nobody"}</span>
      <span className="relative">
        <span className={cn("flex h-12 w-12 items-center justify-center rounded-full border-2 font-mono text-sm font-semibold transition-transform sm:h-16 sm:w-16 sm:text-base", on ? "scale-110 border-foreground bg-foreground text-background" : name ? "border-foreground/25 bg-paper group-hover:border-foreground/70" : "border-dashed border-amber text-amber group-hover:bg-amber/10")}>{name ? initials(name) : "?"}</span>
        <span key={count} className={cn("rise absolute -right-1.5 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px] font-bold", count === 0 ? "bg-muted text-muted-foreground" : name ? "bg-marker text-[#14040b]" : "bg-amber text-background")}>{count}</span>
      </span>
      {/* chair back */}
      <span aria-hidden className={cn("h-2 w-14 sm:w-20", flip ? "rounded-t-full border-t-[3px]" : "rounded-b-full border-b-[3px]", on ? "border-foreground" : "border-foreground/20")} />
    </button>
  );
}

/** The meeting table: pick a chair to see what that person walked out with. Unclaimed work sits at the empty one. */
export function Table({ items, picks }: { items: Item[]; picks: Picks }) {
  const [seat, setSeat] = useState(NOBODY);
  const actions = items.filter((i) => i.kind === "action");
  const of = (name: string) => actions.filter((i) => (i.owner ?? NOBODY) === name);
  const mine = of(seat);
  const chair = (name: string, flip?: boolean) => <Chair key={name || "nobody"} name={name} flip={flip} count={of(name).length} on={seat === name} onPick={() => setSeat(name)} />;
  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex justify-around px-2 sm:px-16">{TOP.map((n) => chair(n, true))}</div>
      <div className="relative my-2 rounded-[2rem] border-2 border-foreground/80 bg-card p-2 sm:rounded-[5rem] sm:px-14 sm:py-5">
        <div aria-live="polite" className="min-h-[17rem]">
          <p className="py-2 text-center font-display text-lg font-semibold">{seat ? `${first(seat)} leaves with ${mine.length || "nothing"}${mine.length ? (mine.length === 1 ? " action" : " actions") : ""}` : mine.length ? `${mine.length} ${mine.length === 1 ? "action" : "actions"} nobody picked up` : "Every action has a name on it"}</p>
          {seat && mine.length === 0 && <p className="mx-auto max-w-sm py-8 text-center text-sm text-muted-foreground">{first(seat)} asked questions and made calls, but took no task. The minutes do not invent one.</p>}
          <ul className="grid gap-2 sm:grid-cols-2">
            {mine.map((it) => (
              <li key={it.id} className="rise rounded-2xl border border-border bg-paper p-3.5 only:sm:col-span-2 only:sm:mx-auto only:sm:max-w-md">
                <p className="text-sm font-semibold leading-snug">{it.text}</p>
                <p className="mt-1.5 font-record text-[0.95rem] italic leading-snug text-muted-foreground"><span className="mk">&ldquo;{it.evidence[0].quote}&rdquo;</span></p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span className="font-mono">{clock(it.evidence[0].line)}</span><span className={cn(!it.due && "text-amber")}>{it.due ? `Due ${shortDate(it.due)}` : "No date"}</span>{openAmbiguities(it).some((a) => a.code === "due-vague") && <span className="font-semibold text-amber">Date unclear</span>}</p>
                {(!seat || it.humanOwner) && (
                  <label className="mt-2 block text-xs font-semibold">{seat ? "Handed over by you" : "Hand it to"}<span className="sr-only">: {it.text}</span>
                    <select value={it.owner ?? ""} onChange={(e) => picks.owner(it.id, e.target.value || null)} className="mt-1 min-h-11 w-full rounded-full border border-dashed border-amber bg-paper px-3.5 text-sm font-medium">
                      <option value="">Nobody yet</option>
                      {PEOPLE.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex justify-around sm:px-10">{BOTTOM.map((n) => chair(n))}</div>
    </div>
  );
}
