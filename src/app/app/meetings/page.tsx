"use client";
import Link from "next/link";
import { useState } from "react";
import { meetingHref, SampleChip, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Icon } from "@/components/kit/icons";
import { Button, Card, Chip, Empty, fieldCls, Field, linkCls, PageHeader } from "@/components/kit/ui";
import { bulk, setArchived, toggleStar } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { allowed, todayFor } from "@/lib/db";
import { filterMeetings, openCalls, seriesList, type MeetingFilter } from "@/lib/derive";
import { csvCell } from "@/lib/export";
import { download } from "@/lib/download";

const CLEAR: MeetingFilter = { q: "", series: "", show: "active", sort: "newest" };
export default function Meetings() {
  const { s } = useWorkspace();
  const act = useAct();
  const [f, setF] = useState<MeetingFilter>(CLEAR);
  const [sel, setSel] = useState<string[]>([]);
  const list = filterMeetings(s, f);
  // Bulk actions only ever touch what is selected and visible.
  const picked = list.filter((m) => sel.includes(m.id)).map((m) => m.id);
  const canEdit = allowed(s, "edit");
  const set = (p: Partial<MeetingFilter>) => setF({ ...f, ...p });
  const exportCsv = () => {
    const rows = [["Meeting", "Date", "Series", "Actions", "Done", "Need a call"], ...list.filter((m) => !picked.length || picked.includes(m.id)).map((m) => { const a = m.items.filter((i) => i.kind === "action"); return [m.title, m.date, m.series, a.length, a.filter((i) => i.done).length, openCalls(m)]; })];
    download("meetings.csv", rows.map((r) => r.map(csvCell).join(",")).join("\r\n"), "text/csv");
  };
  return (
    <>
      <PageHeader title="Meetings" sub="Every transcript that has been read, searchable by anything that was said." actions={<><Button variant="outline" onClick={exportCsv} disabled={!list.length}>Export CSV</Button>{canEdit && <Link href="/app/new/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">New meeting</Link>}</>} />
      <RoleNote need="edit" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Search"><input data-search type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Words, people, tasks" className={fieldCls} /></Field>
        <Field label="Show"><select value={f.show} onChange={(e) => { set({ show: e.target.value as MeetingFilter["show"] }); setSel([]); }} className={fieldCls}><option value="active">Current</option><option value="starred">Starred</option><option value="archived">Archived</option></select></Field>
        <Field label="Series"><select value={f.series} onChange={(e) => set({ series: e.target.value })} className={fieldCls}><option value="">All series</option>{seriesList(s).map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Sort"><select value={f.sort} onChange={(e) => set({ sort: e.target.value as MeetingFilter["sort"] })} className={fieldCls}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title</option><option value="calls">Most open calls</option></select></Field>
      </div>
      {list.length > 0 && canEdit && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={picked.length === list.length} onChange={(e) => setSel(e.target.checked ? list.map((m) => m.id) : [])} />Select all shown</label>
          {picked.length > 0 && <>
            <span className="font-mono text-xs text-muted-foreground" role="status">{picked.length} selected</span>
            <Button variant="outline" onClick={() => { const to = f.show !== "archived"; if (act((x) => setArchived(x, picked, to), to ? "Archived" : "Restored. Approvals need a fresh check.", true)) setSel([]); }}>{f.show === "archived" ? "Restore" : "Archive"}</Button>
            <Button variant="outline" onClick={() => act((x) => bulk(x, picked.filter((id) => !x.meetings[id]?.starred).map((m) => ({ m, i: "" })), (st, r) => toggleStar(st, r.m)), "Starred", true)} disabled={picked.every((id) => s.meetings[id].starred)}>Star</Button>
          </>}
        </div>
      )}
      <p className="sr-only" role="status">{list.length} meetings shown</p>
      {list.length === 0 ? (
        <div className="mt-4"><Empty title={f.show === "archived" && !f.q ? "Archive is empty" : "No meetings match"} body="Try other words or clear the filters." action={<Button variant="outline" onClick={() => setF(CLEAR)}>Clear filters</Button>} /></div>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {list.map((m) => {
            const a = m.items.filter((i) => i.kind === "action");
            const late = a.filter((i) => !i.done && i.due && i.due < todayFor(s, m)).length;
            return (
              <li key={m.id}><Card bar={openCalls(m) ? "var(--amber)" : "var(--foreground)"} className="flex items-start gap-3">
                {canEdit && <label className="flex min-h-11 min-w-6 items-center"><input type="checkbox" className="h-5 w-5" checked={sel.includes(m.id)} onChange={(e) => setSel(e.target.checked ? [...sel, m.id] : sel.filter((x) => x !== m.id))} /><span className="sr-only">Select {m.title}</span></label>}
                <div className="min-w-0 flex-1">
                  <Link href={meetingHref(m.id)} className={cn(linkCls, "break-words")}>{m.title}</Link>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{formatDate(m.date)}{m.series && <> · {m.series}</>} · {a.filter((i) => i.done).length}/{a.length} actions done
                    {openCalls(m) > 0 && <Chip tone="amber">{openCalls(m)} need a call</Chip>}{late > 0 && <Chip tone="marker">{late} overdue</Chip>}{m.archived && <Chip>Archived</Chip>}{m.isSample && <SampleChip />}</p>
                </div>
                {canEdit && <button type="button" aria-pressed={m.starred} aria-label={`Star ${m.title}`} onClick={() => act((x) => toggleStar(x, m.id))} className={cn("inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-muted", m.starred ? "text-signal" : "text-muted-foreground")}><Icon name="star" filled={m.starred} /></button>}
              </Card></li>
            );
          })}
        </ul>
      )}
    </>
  );
}
