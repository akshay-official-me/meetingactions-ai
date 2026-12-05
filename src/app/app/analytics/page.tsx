"use client";
import Link from "next/link";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend, Meter } from "@/components/kit/charts";
import { Empty, linkCls, PageHeader } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { formatDate, shortDate } from "@/lib/dates";
import { actionRows, analytics } from "@/lib/derive";

const KINDS = [["done", "Done", "bg-ok"], ["open", "On track", "bg-foreground"], ["due soon", "Due soon", "bg-foreground/45"], ["needs a call", "Waiting on a call", "bg-amber"], ["overdue", "Overdue", "bg-marker"]] as const;

export default function Analytics() {
  const { s } = useWorkspace();
  const a = analytics(s);
  const rows = actionRows(s);
  const order = rows.slice().sort((x, y) => KINDS.findIndex((k) => k[0] === x.status) - KINDS.findIndex((k) => k[0] === y.status));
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
              <div className="mt-3"><Meter value={a.done} max={a.total} label="Actions completed" /><p className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground"><span>0 done</span><span>Completion</span><span>all {a.total}</span></p></div>
              <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground"><b className="text-foreground">{a.clearAtFirstRead}%</b> were clear at first read, with both owner and date said out loud. {a.needsCall === 0 && "Nothing is waiting on a call."}</p>
              {a.needsCall > 0 && <Link href="/app/actions/?status=needs%20a%20call" className={`${linkCls} text-sm`}>{a.needsCall} still {a.needsCall === 1 ? "needs" : "need"} a call</Link>}
            </div>
            <div className="min-w-0">
              <p className="kicker mb-3">Every action, one block each</p>
              <div aria-hidden className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
                {order.map((r, i) => <i key={r.key} title={`${r.it.text} (${r.status})`} className={cn("rise aspect-square rounded-md", KINDS.find((k) => k[0] === r.status)?.[2])} style={{ animationDelay: `${Math.min(i * 18, 600)}ms` }} />)}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">{KINDS.map(([k, label, c]) => <li key={k} className="flex items-center gap-2"><i aria-hidden className={cn("h-3 w-3 rounded-sm", c)} />{label} <b className="tabular-nums">{rows.filter((r) => r.status === k).length}</b></li>)}</ul>
            </div>
          </section>
          <Fig title="Actions by owner" note="Who is carrying what." table={{ head: ["Owner", "Done", "Open", "Overdue"], rows: a.owners.map((o) => [o.owner, o.done, o.open, o.overdue]) }}>
            <Legend names={["Done", "Open", "Overdue"]} />
            <Bars label="Actions by owner" rows={a.owners.map((o) => ({ label: o.owner, parts: [o.done, o.open, o.overdue] }))} />
          </Fig>
          <div className="grid gap-5 lg:grid-cols-2">
            <Fig title="Follow-through by meeting" note="Oldest first." table={{ head: ["Meeting", "Date", "Done", "Open"], rows: a.meetings.map((m) => [m.title, formatDate(m.date), m.done, m.open]) }}>
              <Legend names={["Done", "Open"]} />
              <Bars label="Actions by meeting" rows={a.meetings.map((m) => ({ label: `${shortDate(m.date)} ${m.title}`, parts: [m.done, m.open] }))} />
            </Fig>
            <div className="space-y-5">
              <Fig title="What the room leaves vague" note="Open actions waiting for a person to decide." table={{ head: ["Question", "Actions"], rows: a.flags.map((f) => [f.label, f.n]) }}>
                <Bars label="Open questions by type" rows={a.flags.map((f) => ({ label: f.label, parts: [f.n] }))} />
              </Fig>
              <Fig title="Follow-up drafts" table={{ head: ["State", "Drafts"], rows: [["Approved", a.drafts.approved], ["Waiting", a.drafts.waiting], ["Rejected", a.drafts.rejected]] }}>
                <Bars label="Drafts by state" rows={[{ label: "Approved", parts: [a.drafts.approved] }, { label: "Waiting", parts: [0, a.drafts.waiting] }, { label: "Rejected", parts: [0, 0, a.drafts.rejected] }]} />
              </Fig>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
