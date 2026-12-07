"use client";
import Link from "next/link";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend, Meter } from "@/components/kit/charts";
import { Empty, linkCls, PageHeader } from "@/components/kit/ui";
import { formatDate, shortDate } from "@/lib/dates";
import { actionRows, analytics, NOBODY, type Row } from "@/lib/derive";

/** One colour per state, used by every figure on this page. */
const KINDS = [
  { key: "done", name: "Done", fill: "var(--ok)" },
  { key: "open", name: "On track", fill: "var(--foreground)" },
  { key: "due soon", name: "Due soon", fill: "color-mix(in oklab, var(--foreground) 45%, transparent)" },
  { key: "needs a call", name: "Waiting on a call", fill: "var(--amber)" },
  { key: "overdue", name: "Overdue", fill: "var(--marker)" },
];
const NAMES = KINDS.map((k) => k.name);
const tally = (rows: Row[]) => KINDS.map((k) => rows.filter((r) => r.status === k.key).length);

export default function Analytics() {
  const { s } = useWorkspace();
  const a = analytics(s);
  const rows = actionRows(s);
  const order = rows.slice().sort((x, y) => KINDS.findIndex((k) => k.key === x.status) - KINDS.findIndex((k) => k.key === y.status));
  const waiting = rows.filter((r) => r.status === "needs a call").length;
  const owners = a.owners.map((o) => ({ label: o.owner, parts: tally(rows.filter((r) => (r.it.owner ?? NOBODY) === o.owner)) }));
  const meetings = a.meetings.map((m) => ({ label: m.title, sub: shortDate(m.date), date: m.date, parts: tally(rows.filter((r) => r.m.id === m.id)) }));
  const draftSeries = [{ name: "Approved", fill: "var(--ok)" }, { name: "Waiting", fill: "var(--amber)" }, { name: "Rejected", fill: "var(--muted-foreground)" }];
  return (
    <>
      <PageHeader title="Analytics" sub="Counted live from current (not archived) meetings in this browser." />
      {a.total === 0 ? <Empty title="No actions to count" body="Read a meeting and the charts fill in." /> : (
        <div className="space-y-5">
          <section aria-labelledby="follow-h" className="sheet grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-12">
            <div>
              <h2 id="follow-h" className="text-lg">Follow-through</h2>
              <p className="mt-1 font-display text-7xl font-extrabold leading-none tabular-nums">{a.completion}<span className="text-3xl">%</span></p>
              <p className="mt-2 text-sm"><b>{a.done} of {a.total} actions completed.</b> {a.overdue} of the {a.open} still open are overdue.</p>
              <div className="mt-3"><Meter done value={a.done} max={a.total} label="Actions completed" /><p className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground"><span>0 done</span><span>Completion</span><span>all {a.total}</span></p></div>
              <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground"><b className="text-foreground">{a.clearAtFirstRead}%</b> were clear at first read, with both owner and date said out loud. {waiting === 0 && "Nothing is waiting on a call."}</p>
              {waiting > 0 && <Link href="/app/actions/?status=needs%20a%20call" className={`${linkCls} text-sm`}>{waiting} still {waiting === 1 ? "needs" : "need"} a call</Link>}
            </div>
            <div className="min-w-0">
              <p className="kicker mb-3">Every action, one block each</p>
              <div aria-hidden className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
                {order.map((r, i) => <i key={r.key} title={`${r.it.text} (${r.status})`} className="rise aspect-square rounded-md" style={{ background: KINDS.find((k) => k.key === r.status)?.fill, animationDelay: `${Math.min(i * 18, 600)}ms` }} />)}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">{KINDS.map((k) => <li key={k.key} className="flex items-center gap-2"><i aria-hidden className="h-3 w-3 rounded-sm" style={{ background: k.fill }} />{k.name} <b className="tabular-nums">{rows.filter((r) => r.status === k.key).length}</b></li>)}</ul>
            </div>
          </section>
          <Fig title="Actions by owner" note="Who is carrying what. Same colours as the blocks above." table={{ head: ["Owner", ...NAMES], rows: owners.map((o) => [o.label, ...o.parts]) }}>
            <Legend series={KINDS} />
            <Bars label="Actions by owner" series={KINDS} rows={owners} />
          </Fig>
          <div className="grid gap-5 lg:grid-cols-2">
            <Fig title="Follow-through by meeting" note="Oldest first." table={{ head: ["Meeting", "Date", ...NAMES], rows: meetings.map((m) => [m.label, formatDate(m.date), ...m.parts]) }}>
              <Legend series={KINDS} />
              <Bars stacked label="Actions by meeting" series={KINDS} rows={meetings} />
            </Fig>
            <div className="space-y-5">
              <Fig title="What the room leaves vague" note="Open actions waiting for a person to decide." table={{ head: ["Question", "Actions"], rows: a.flags.map((f) => [f.label, f.n]) }}>
                <Bars label="Open questions by type" series={[{ name: "Waiting on a call", fill: "var(--amber)" }]} rows={a.flags.map((f) => ({ label: f.label, parts: [f.n] }))} />
              </Fig>
              <Fig title="Follow-up drafts" table={{ head: ["State", "Drafts"], rows: [["Approved", a.drafts.approved], ["Waiting", a.drafts.waiting], ["Rejected", a.drafts.rejected]] }}>
                <Bars label="Drafts by state" series={draftSeries} rows={[{ label: "Approved", parts: [a.drafts.approved] }, { label: "Waiting", parts: [0, a.drafts.waiting] }, { label: "Rejected", parts: [0, 0, a.drafts.rejected] }]} />
              </Fig>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
