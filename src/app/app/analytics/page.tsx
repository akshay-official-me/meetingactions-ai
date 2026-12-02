"use client";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend, Meter, Stat } from "@/components/kit/charts";
import { Empty, PageHeader } from "@/components/kit/ui";
import { formatDate } from "@/lib/dates";
import { analytics } from "@/lib/derive";

export default function Analytics() {
  const { s } = useWorkspace();
  const a = analytics(s);
  return (
    <>
      <PageHeader title="Analytics" sub="Counted live from current (not archived) meetings in this browser." />
      {a.total === 0 ? <Empty title="No actions to count" body="Read a meeting and the charts fill in." /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Completion" value={`${a.completion}%`} sub={`${a.done} of ${a.total} done`} />
            <Stat label="Overdue" value={a.overdue} sub={`of ${a.open} open`} />
            <Stat label="Needs a call" value={a.needsCall} sub="open and vague" />
            <Stat label="Clear at first read" value={`${a.clearAtFirstRead}%`} sub="owner and date both clear" />
          </div>
          <Meter value={a.done} max={a.total} label="Actions completed" />
          <Fig title="Actions by owner" note="Who is carrying what." table={{ head: ["Owner", "Done", "Open", "Overdue"], rows: a.owners.map((o) => [o.owner, o.done, o.open, o.overdue]) }}>
            <Legend names={["Done", "Open", "Overdue"]} />
            <Bars label="Actions by owner" rows={a.owners.map((o) => ({ label: o.owner, parts: [o.done, o.open, o.overdue] }))} />
          </Fig>
          <div className="grid gap-4 lg:grid-cols-2">
            <Fig title="Follow-through by meeting" note="Oldest first." table={{ head: ["Meeting", "Date", "Done", "Open"], rows: a.meetings.map((m) => [m.title, formatDate(m.date), m.done, m.open]) }}>
              <Legend names={["Done", "Open"]} />
              <Bars label="Actions by meeting" rows={a.meetings.map((m) => ({ label: `${formatDate(m.date).replace(/ \d{4}$/, "")} ${m.title}`, parts: [m.done, m.open] }))} />
            </Fig>
            <div className="space-y-4">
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
