"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Marked } from "@/components/app/marked";
import { meetingHref, SampleChip, StatusChip } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Icon, IconCheck } from "@/components/kit/icons";
import { btnOutline, btnPrimary, Button, Empty, linkCls } from "@/components/kit/ui";
import { dismissOnboarding } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate, shortDate } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { actionRows, draftQueue, meetingsOf, needsCallRows, openCalls } from "@/lib/derive";

/** First-run steps, folded into one small pill that can be dismissed. */
function Setup() {
  const { s, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", off);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", off); };
  }, [open]);
  if (s.onboarding.dismissed) return null;
  const steps = [
    { id: "meeting", label: "Read a meeting of your own (or the sample)", href: "/app/new/" },
    { id: "call", label: "Make one call the room left vague", href: "/app/actions/?status=needs%20a%20call" },
    { id: "approve", label: "Approve a follow-up draft", href: "/app/approvals/" },
  ];
  const called = s.audit.some((a) => a.id >= 1000 && (a.type === "owner" || a.type === "due"));
  const done = (id: string) => (id === "call" ? called : !!s.onboarding.steps[id]);
  const n = steps.filter((x) => done(x.id)).length;
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-xs font-semibold hover:border-foreground/50">
        <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" className="-rotate-90"><circle cx="10" cy="10" r="8" fill="none" stroke="var(--border)" strokeWidth="3" /><circle cx="10" cy="10" r="8" fill="none" stroke="var(--marker)" strokeWidth="3" pathLength="3" strokeDasharray={`${n} 3`} /></svg>
        Setup {n} of 3
      </button>
      {open && (
        <div className="rise absolute right-0 top-12 z-20 w-[19rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-2 shadow-[var(--lift)] ring-1 ring-foreground/10">
          <ol>{steps.map((st, i) => (
            <li key={st.id}><Link href={st.href} className="flex min-h-12 items-center gap-3 rounded-xl px-2.5 text-sm hover:bg-muted">
              <span aria-hidden className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]", done(st.id) ? "border-ok bg-ok text-background" : "border-foreground/40")}>{done(st.id) ? <IconCheck width={13} height={13} /> : i + 1}</span>
              <span className="min-w-0 flex-1">{st.label}</span>{done(st.id) && <span className="sr-only">Done</span>}
            </Link></li>
          ))}</ol>
          <Button variant="ghost" className="mt-1 w-full" onClick={() => update((x) => dismissOnboarding(x).s)}>Dismiss setup</Button>
        </div>
      )}
    </div>
  );
}

/** The desk opens on the work itself: the latest transcript with what it produced in the margin. */
export default function Desk() {
  const { s } = useWorkspace();
  const meetings = meetingsOf(s).slice().sort((a, b) => b.date.localeCompare(a.date));
  const [picked, setPicked] = useState("");
  const m = meetings.find((x) => x.id === picked) ?? meetings[0];
  const calls = needsCallRows(s);
  const overdue = actionRows(s).filter((r) => r.status === "overdue");
  const waiting = draftQueue(s).filter((x) => x.d.status === "pending");
  const canAdd = allowed(s, "edit");
  const todo = [
    { n: calls.length, label: `call${calls.length === 1 ? "" : "s"} to make`, href: "/app/actions/?status=needs%20a%20call", dot: "bg-amber" },
    { n: overdue.length, label: "overdue", href: "/app/actions/?status=overdue", dot: "bg-marker" },
    { n: waiting.length, label: `follow-up${waiting.length === 1 ? "" : "s"} to approve`, href: "/app/approvals/", dot: "bg-foreground" },
  ].filter((x) => x.n > 0);

  if (!m) return (
    <>
      <h1 className="mb-5 text-4xl">Your desk is clear</h1>
      <Empty title="No meetings yet" body="Paste a transcript and the actions appear beside the lines that said them." action={canAdd ? <Link href="/app/new/" className={btnPrimary}>Add a meeting</Link> : undefined} />
    </>
  );
  const actions = m.items.filter((i) => i.kind === "action");
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <div role="group" aria-label="Recent meetings" className="rail-x -mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto p-1 max-lg:[mask-image:linear-gradient(90deg,#000_86%,transparent)]">
          {meetings.slice(0, 4).map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === m.id} onClick={() => setPicked(x.id)} className={cn("flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs", x.id === m.id ? "border-foreground bg-foreground font-semibold text-background" : "border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground")}>
              <span className="whitespace-nowrap">{shortDate(x.date)}</span><span className="whitespace-nowrap">{x.series || x.title}</span>
              {openCalls(x) > 0 && <span className="flex items-center gap-1 font-mono text-[10px]"><i aria-hidden className="h-2 w-2 rounded-full bg-amber" />{openCalls(x)}<span className="sr-only"> calls waiting</span></span>}
            </button>
          ))}
        </div>
        <Setup />
      </div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <div className="min-w-0 flex-1 basis-96">
          <p className="kicker flex flex-wrap items-center gap-3"><span>{m.id === meetings[0].id ? "Latest on your desk" : "On your desk"} · {formatDate(m.date)} · {actions.length} action{actions.length === 1 ? "" : "s"}</span>{m.isSample && <SampleChip />}</p>
          <h1 className="mt-1 break-words text-3xl lg:text-[2.1rem] lg:leading-[1.1]">{m.title}</h1>
        </div>
        <Link href={meetingHref(m.id)} className={btnOutline}>Open the meeting<Icon name="chevron" size={14} /></Link>
      </div>
      {todo.length > 0 ? (
        <p className="mb-3 grid auto-cols-fr grid-flow-col border-y border-border py-0.5 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-x-1">
          <span className="mr-2 hidden text-muted-foreground sm:inline">Across all meetings</span>
          {todo.map((t) => <Link key={t.href} href={t.href} className="flex min-h-14 flex-col items-center justify-start rounded-xl px-1 pt-1 text-center text-xs leading-tight hover:bg-card sm:min-h-11 sm:flex-row sm:justify-center sm:gap-2 sm:pt-0 sm:rounded-full sm:px-3 sm:text-sm"><span className="flex items-center gap-1.5"><i aria-hidden className={cn("h-2.5 w-2.5 rounded-full", t.dot)} /><b className="font-display text-lg tabular-nums">{t.n}</b></span> <span>{t.label}</span><Icon name="chevron" size={12} className="hidden sm:block" /></Link>)}
        </p>
      ) : <p className="mb-3 border-y border-border py-3 text-sm text-muted-foreground">Nothing is waiting on you: no vague owners or dates, nothing overdue, no drafts to approve.</p>}
      <Marked key={m.id} m={m} items={actions} before={actions.length === 0 ? <Empty title="No actions here" body="Nothing in this transcript was read as an action." action={<Link href={meetingHref(m.id)} className={linkCls}>Open the meeting</Link>} /> : undefined} />
      {overdue.length > 0 && (
        <section aria-labelledby="late-h" className="mt-12">
          <h2 id="late-h" className="mb-2 text-xl">Overdue, wherever it was said</h2>
          <ul className="divide-y divide-border border-y border-border">{overdue.slice(0, 5).map((r) => (
            <li key={r.key}><Link href={meetingHref(r.m.id, "actions", r.it.id)} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-1 py-2 hover:bg-card"><span className="min-w-0 flex-1 basis-64 font-medium">{r.it.text}</span><span className="text-xs text-muted-foreground">{r.it.owner ?? "No owner"} · {r.m.title}</span><StatusChip status={r.status} due={r.it.due} item={r.it} /></Link></li>
          ))}</ul>
        </section>
      )}
    </>
  );
}
