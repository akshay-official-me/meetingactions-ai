"use client";
import Link from "next/link";
import { useState } from "react";
import { meetingHref } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Button, Card, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { formatDate } from "@/lib/dates";
import { download } from "@/lib/download";
import { csvCell } from "@/lib/export";

export default function Activity() {
  const { s } = useWorkspace();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [meeting, setMeeting] = useState("");
  const [n, setN] = useState(40);
  const all = [...s.audit].reverse();
  const rows = all.filter((a) => (!type || a.type === type) && (!meeting || a.meeting === meeting) && (!q || `${a.detail} ${a.actor}`.toLowerCase().includes(q.trim().toLowerCase())));
  const title = (id: string) => (Object.hasOwn(s.meetings, id) ? s.meetings[id].title : "");
  const csv = () => download("activity.csv", [["When (UTC)", "Who", "Type", "Detail", "Meeting"], ...rows.map((a) => [a.at, a.actor, a.type, a.detail, title(a.meeting)])].map((r) => r.map(csvCell).join(",")).join("\r\n"), "text/csv");
  const clear = () => { setQ(""); setType(""); setMeeting(""); };
  return (
    <>
      <PageHeader title="Activity" sub="Who changed what. Kept in this browser, newest first." actions={<Button variant="outline" onClick={csv} disabled={!rows.length}>Export CSV</Button>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Words or a name" className={fieldCls} /></Field>
        <Field label="Type"><select value={type} onChange={(e) => setType(e.target.value)} className={fieldCls}><option value="">All types</option>{[...new Set(s.audit.map((a) => a.type))].sort().map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Meeting"><select value={meeting} onChange={(e) => setMeeting(e.target.value)} className={fieldCls}><option value="">All meetings</option>{s.order.map((id) => <option key={id} value={id}>{title(id)}</option>)}</select></Field>
      </div>
      <p className="mt-3 font-mono text-xs text-muted-foreground" role="status">{rows.length} entries</p>
      {rows.length === 0 ? <div className="mt-2"><Empty title="Nothing matches" body="Try other words or clear the filters." action={<Button variant="outline" onClick={clear}>Clear filters</Button>} /></div> : (
        <ol className="mt-2 space-y-2">
          {rows.slice(0, n).map((a) => <li key={a.id}><Card><p className="break-words text-sm">{a.detail}</p><p className="font-mono text-[11px] text-muted-foreground">{formatDate(a.at.slice(0, 10))} {a.at.slice(11, 16)} UTC · {a.actor} · {a.type}</p>{title(a.meeting) && <Link href={meetingHref(a.meeting, "history")} className={`${linkCls} text-xs`}>{title(a.meeting)}</Link>}</Card></li>)}
        </ol>
      )}
      {rows.length > n && <Button variant="outline" className="mt-3" onClick={() => setN(n + 40)}>Show more</Button>}
    </>
  );
}
