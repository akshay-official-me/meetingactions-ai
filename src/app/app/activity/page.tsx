"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar, meetingHref } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Button, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { formatDate } from "@/lib/dates";
import { download } from "@/lib/download";
import { csvCell } from "@/lib/export";

/** Entries arrive newest first; consecutive ones from the same day share a heading. */
function days<T extends { at: string }>(list: T[]) {
  const out: [string, T[]][] = [];
  for (const x of list) { const d = x.at.slice(0, 10); const last = out[out.length - 1]; if (last?.[0] === d) last[1].push(x); else out.push([d, [x]]); }
  return out;
}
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
        <div className="mt-3 space-y-6">
          {days(rows.slice(0, n)).map(([day, list]) => (
            <section key={day} className="grid gap-2 lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-6">
              <h2 className="font-display text-lg font-semibold lg:sticky lg:top-24 lg:self-start lg:pt-3">{formatDate(day)}</h2>
              <ol className="sheet divide-y divide-border">
                {list.map((a) => (
                  <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-4 py-3 sm:grid-cols-[3.5rem_auto_minmax(0,1fr)]">
                    <time dateTime={a.at} className="hidden pt-1 font-mono text-xs text-muted-foreground sm:block">{a.at.slice(11, 16)}</time>
                    <Avatar name={a.actor} size={28} />
                    <div className="min-w-0">
                      <p className="break-words text-sm leading-snug">{a.detail}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{a.actor} · {a.type}<span className="sm:hidden"> · {a.at.slice(11, 16)}</span> · UTC</p>
                      {title(a.meeting) && <Link href={meetingHref(a.meeting, "history")} className={`${linkCls} -mb-2.5 -mt-1.5 text-xs`}>{title(a.meeting)}</Link>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
      {rows.length > n && <Button variant="outline" className="mt-3" onClick={() => setN(n + 40)}>Show more</Button>}
    </>
  );
}
