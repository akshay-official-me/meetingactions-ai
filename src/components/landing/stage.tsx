"use client";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/app/parts";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { openAmbiguities, type Item } from "@/lib/types";
import { asks, clock, DAYS, first, lastLine, PARSED, PEOPLE, type Picks } from "./demo";

const TOTAL = PARSED.lines.length;
const words = (t: string) => t.split(/\s+/).length;
const LONGEST = Math.max(...PARSED.lines.map((l) => words(l.text)));
const chip = "min-h-11 rounded-full border border-border bg-paper px-3.5 text-[13px] font-semibold hover:border-foreground/70";
const round = "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-foreground/30 hover:border-foreground/80 disabled:opacity-35";

type Kind = "action" | "call" | "decision" | "talk";
const TONE: Record<Kind, string> = { action: "bg-marker", call: "bg-amber", decision: "bg-foreground", talk: "bg-muted-foreground/35" };

function kindOf(items: Item[], n: number): Kind {
  const here = items.filter((i) => i.evidence.some((e) => e.line === n));
  if (here.some((i) => i.kind === "action" && openAmbiguities(i).length)) return "call";
  return here.some((i) => i.kind === "action") ? "action" : here.length ? "decision" : "talk";
}

/** Play the meeting: the line being said on the left, the minutes it produces on the right. */
export function Stage({ items, picks }: { items: Item[]; picks: Picks }) {
  const [at, setAt] = useState(14);
  const [playing, setPlaying] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => (at >= TOTAL ? setPlaying(false) : setAt(at + 1)), 900 + words(PARSED.lines[at - 1].text) * 55);
    return () => clearTimeout(t);
  }, [playing, at]);

  const line = PARSED.lines[at - 1];
  const go = (n: number) => { setPlaying(false); setAt(Math.min(TOTAL, Math.max(1, n))); };
  const noted = items.filter((i) => lastLine(i) <= at).sort((a, b) => lastLine(b) - lastLine(a));
  const here = noted.filter((i) => i.evidence.some((e) => e.line === at));
  const actions = noted.filter((i) => i.kind === "action");
  const open = actions.filter((i) => openAmbiguities(i).length).length;

  return (
    <div className="sheet overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="flex min-w-0 flex-col p-4 sm:p-7">
          <div aria-live={playing ? "off" : "polite"} className="flex-1">
            <p className="min-h-11 font-record text-[0.95rem] leading-snug text-muted-foreground">{at > 1 ? <><b className="font-sans text-xs">{first(PARSED.lines[at - 2].speaker ?? "")}</b> {PARSED.lines[at - 2].text}</> : "The meeting starts."}</p>
            <div key={at} className="rise mt-3 min-h-[13rem] border-y border-border py-4 sm:min-h-[11.5rem]">
              <p className="flex items-center gap-2.5 text-sm font-semibold"><Avatar name={line.speaker ?? null} size={32} />{line.speaker}<span className="ml-auto font-mono text-xs font-medium text-muted-foreground">line {at} · {clock(at)}</span></p>
              <blockquote className="mt-3 font-record text-[1.45rem] leading-[1.32] sm:text-[1.85rem]"><span className={cn(kindOf(items, at) !== "talk" && "mk")}>{line.text}</span></blockquote>
            </div>
            <p className="mt-3 min-h-11 font-record text-[0.95rem] leading-snug text-muted-foreground">{at < TOTAL ? <><b className="font-sans text-xs">{first(PARSED.lines[at].speaker ?? "")}</b> {PARSED.lines[at].text}</> : "Meeting ends."}</p>
          </div>
          <div className="mt-3 min-h-[8.5rem]">
            {here.length === 0 && <p className="text-sm text-muted-foreground">{kindOf(items, at) === "talk" ? "Talk only. Nothing to write down from this line." : "Heard. It is written down once the reply is in."}</p>}
            {here.map((it) => (
              <div key={it.id} className={cn("rise rounded-xl px-3.5 py-3", asks(it, "owner") || asks(it, "due") ? "bg-amber/10" : "bg-marker/10")}>
                <p className="text-sm leading-snug">
                  <b className={cn("font-display text-base", (asks(it, "owner") || asks(it, "due")) && "text-amber")}>{it.kind === "decision" ? "Decision noted." : asks(it, "owner") ? "Who? Nobody was named." : asks(it, "due") ? "Which day? None was said." : "Action noted."}</b>{" "}
                  {it.text}
                </p>
                {asks(it, "owner") && <div role="group" aria-label={`Name an owner for: ${it.text}`} className="mt-2 flex flex-wrap gap-1.5">{PEOPLE.map((p) => <button key={p} type="button" className={chip} onClick={() => picks.owner(it.id, p)}>{first(p)} takes it</button>)}</div>}
                {!asks(it, "owner") && asks(it, "due") && <div role="group" aria-label={`Pick a date for: ${it.text}`} className="mt-2 flex flex-wrap gap-1.5">{DAYS.map((d) => <button key={d} type="button" className={chip} onClick={() => picks.due(it.id, d)}>{shortDate(d)}</button>)}</div>}
                {it.humanOwner && <p className="mt-1 text-xs text-muted-foreground">You gave it to {it.owner}. <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => picks.owner(it.id, null)}>Take it back</button></p>}
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 border-t border-border bg-card p-4 sm:p-6 lg:border-l lg:border-t-0">
          <h2 className="text-xl">Minutes, written as they speak</h2>
          <p role="status" className="mt-1 font-mono text-xs text-muted-foreground">{actions.length} actions · {noted.length - actions.length} decisions · <span className={cn(open > 0 && "text-amber")}>{open} to settle</span></p>
          <div tabIndex={0} role="region" aria-label="Minutes so far" className="mt-3 lg:h-[27rem] lg:overflow-y-auto lg:pr-1 [scrollbar-width:thin]">
            {noted.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nothing yet. Press play.</p>}
            <ol className="divide-y divide-border">
              {noted.map((it, i) => (
                <li key={it.id} className={cn("rise", i > 2 && !all && "hidden lg:block")}>
                  <button type="button" onClick={() => go(lastLine(it))} className="grid min-h-11 w-full grid-cols-[0.75rem_minmax(0,1fr)] gap-x-2.5 py-2.5 text-left hover:bg-marker/10">
                    <i aria-hidden className={cn("mt-1.5 h-2.5 w-2.5 rounded-sm", it.kind === "decision" ? TONE.decision : openAmbiguities(it).length ? TONE.call : TONE.action)} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-snug">{it.text}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {it.kind === "decision" ? "Decided" : <><span className={cn(!it.owner && "text-amber")}>{it.owner ?? "Nobody yet"}</span> · <span className={cn(!it.due && "text-amber")}>{it.due ? shortDate(it.due) : "no date"}</span></>} · line {it.evidence.map((e) => e.line).join(", ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          {noted.length > 3 && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="min-h-11 text-sm font-semibold underline underline-offset-4 lg:hidden">{all ? "Show the latest three" : `Show all ${noted.length}`}</button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border p-4 sm:flex-nowrap sm:px-7">
        <div className="order-2 flex items-center gap-2 sm:order-1">
          <button type="button" aria-label="Previous line" className={round} disabled={at === 1} onClick={() => go(at - 1)}><svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 2h2v10H3zM12 2v10L5.500 7z" /></svg></button>
          <button type="button" aria-label={playing ? "Pause" : at === TOTAL ? "Play from the start" : "Play the meeting"} className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:opacity-85" onClick={() => { if (playing) return setPlaying(false); if (at === TOTAL) setAt(1); setPlaying(true); }}>
            <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="currentColor">{playing ? <path d="M4 3h4v12H4zM10 3h4v12h-4z" /> : <path d="M5 2.500v13l11-6.500z" />}</svg>
          </button>
          <button type="button" aria-label="Next line" className={round} disabled={at === TOTAL} onClick={() => go(at + 1)}><svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M9 2h2v10H9zM2 2l6.500 5L2 12z" /></svg></button>
        </div>
        <div className="relative order-1 h-16 w-full min-w-0 rounded-lg has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-4 has-[input:focus-visible]:outline-ring sm:order-2">
          <div aria-hidden className="flex h-full items-center gap-[2px] sm:gap-1">
            {PARSED.lines.map((l) => <i key={l.n} className={cn("min-w-0 flex-1 rounded-full transition-opacity", TONE[kindOf(items, l.n)], l.n > at && "opacity-35", l.n === at && "ring-2 ring-foreground ring-offset-2 ring-offset-paper")} style={{ height: `${22 + (words(l.text) / LONGEST) * 78}%` }} />)}
          </div>
          <input type="range" min={1} max={TOTAL} value={at} onChange={(e) => go(Number(e.target.value))} aria-label="Position in the meeting" aria-valuetext={`Line ${at} of ${TOTAL}, ${line.speaker}, ${clock(at)}`} className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0" />
        </div>
        <p className="order-3 ml-auto shrink-0 text-right font-mono text-xs text-muted-foreground"><b className="block text-lg text-foreground">{clock(at)}</b>of {clock(TOTAL)}</p>
      </div>
      <ul aria-label="Key to the timeline" className="flex flex-wrap gap-x-5 gap-y-1 px-4 pb-4 text-xs text-muted-foreground sm:px-7">
        {([["action", "Action"], ["call", "Needs a person to decide"], ["decision", "Decision"], ["talk", "Talk"]] as const).map(([k, label]) => <li key={k} className="flex items-center gap-1.5"><i aria-hidden className={cn("h-2.5 w-2.5 rounded-full", TONE[k])} />{label}</li>)}
      </ul>
    </div>
  );
}
