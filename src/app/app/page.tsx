"use client";
import Link from "next/link";
import { meetingHref, SampleChip, StatusChip } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { IconCheck } from "@/components/kit/icons";
import { Stat } from "@/components/kit/charts";
import { Button, Card, Empty, linkCls, PageHeader } from "@/components/kit/ui";
import { dismissOnboarding } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed, me } from "@/lib/db";
import { actionRows, draftQueue, meetingsOf, needsCallRows, openCalls } from "@/lib/derive";

export default function Overview() {
  const { s, update } = useWorkspace();
  const rows = actionRows(s);
  const calls = needsCallRows(s);
  const overdue = rows.filter((r) => r.status === "overdue");
  const waiting = draftQueue(s).filter((x) => x.d.status === "pending");
  const meetings = meetingsOf(s).slice().sort((a, b) => b.date.localeCompare(a.date));
  const steps = [
    { id: "meeting", label: "Read a meeting of your own (or the sample transcript)", href: "/app/new/" },
    { id: "call", label: "Make one call: set an owner or date the room left vague", href: "/app/actions/" },
    { id: "approve", label: "Approve a follow-up draft", href: "/app/approvals/" },
  ];
  const called = s.audit.some((a) => a.id >= 1000 && (a.type === "owner" || a.type === "due"));
  const done = (id: string) => (id === "call" ? called : !!s.onboarding.steps[id]);
  return (
    <>
      <PageHeader title={`Hello, ${me(s)!.name.split(" ")[0]}`} sub="What the last meetings left for you to decide, chase and send."
        actions={allowed(s, "edit") ? <Link href="/app/new/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">New meeting</Link> : undefined} />
      {!s.onboarding.dismissed && (
        <Card className="mb-5" bar="var(--marker)">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">First run: three steps</h2><Button variant="ghost" onClick={() => update((x) => dismissOnboarding(x).s)}>Dismiss setup</Button></div>
          <ol className="mt-1">
            {steps.map((st, i) => (
              <li key={st.id} className="flex items-center gap-3">
                <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-foreground/40 font-mono text-[11px]">{done(st.id) ? <IconCheck width={14} height={14} /> : i + 1}</span>
                <Link href={st.href} className={`${linkCls} text-sm`}>{st.label}</Link>{done(st.id) && <span className="text-xs text-ok">Done</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Needs your call" value={calls.length} sub="vague owner or date" href="/app/actions/?status=needs%20a%20call" />
        <Stat label="Overdue" value={overdue.length} sub="past the due date" href="/app/actions/?status=overdue" />
        <Stat label="Drafts waiting" value={waiting.length} sub="for approval" href="/app/approvals/" />
        <Stat label="Open actions" value={rows.filter((r) => !r.it.done).length} sub={`across ${meetings.length} meetings`} href="/app/actions/?status=unfinished" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="calls-h">
          <h2 id="calls-h" className="mb-2 text-xl">Waiting on your call</h2>
          {calls.length === 0 ? <Empty title="Nothing vague" body="Every open action has a clear owner and date." /> : (
            <ul className="space-y-2">{calls.slice(0, 5).map((r) => <li key={r.key}><Card bar="var(--amber)"><Link href={meetingHref(r.m.id, "actions", r.it.id)} className="flex min-h-11 items-center font-semibold hover:underline">{r.it.text}</Link><p className="text-xs text-muted-foreground">{r.it.owner ?? "No owner"} · {r.m.title}</p></Card></li>)}</ul>
          )}
          {calls.length > 5 && <Link href="/app/actions/?status=needs%20a%20call" className={`${linkCls} mt-1 text-sm`}>See all {calls.length}</Link>}
        </section>
        <section aria-labelledby="recent-h">
          <h2 id="recent-h" className="mb-2 text-xl">Recent meetings</h2>
          {meetings.length === 0 ? <Empty title="No meetings yet" body="Paste a transcript and the actions appear with the lines that said them." action={<Link href="/app/new/" className={linkCls}>Add a meeting</Link>} /> : (
            <ul className="space-y-2">{meetings.slice(0, 5).map((m) => <li key={m.id}><Card><Link href={meetingHref(m.id)} className="flex min-h-11 items-center font-semibold hover:underline">{m.title}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{formatDate(m.date)} · {m.items.filter((i) => i.kind === "action").length} actions{openCalls(m) ? ` · ${openCalls(m)} need a call` : ""}{m.isSample && <SampleChip />}</p></Card></li>)}</ul>
          )}
          {overdue.length > 0 && <><h2 className="mb-2 mt-5 text-xl">Overdue</h2><ul className="space-y-2">{overdue.slice(0, 4).map((r) => <li key={r.key}><Card bar="var(--amber)"><Link href={meetingHref(r.m.id, "actions", r.it.id)} className="flex min-h-11 items-center font-semibold hover:underline">{r.it.text}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{r.it.owner ?? "No owner"} <StatusChip status={r.status} due={r.it.due} /></p></Card></li>)}</ul></>}
        </section>
      </div>
    </>
  );
}
