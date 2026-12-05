"use client";
import Link from "next/link";
import { useState } from "react";
import { meetingHref, SampleChip, RoleNote } from "@/components/app/parts";
import { Tape } from "@/components/app/tape";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Icon } from "@/components/kit/icons";
import { btnPrimary, Button, Chip, Empty, fieldCls, Field, linkCls, PageHeader } from "@/components/kit/ui";
import { bulk, setArchived, toggleStar } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { allowed, todayFor } from "@/lib/db";
import { filterMeetings, openCalls, seriesList, type MeetingFilter } from "@/lib/derive";
import { csvCell } from "@/lib/export";
import { parseTranscript } from "@/lib/transcript";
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
      <PageHeader title="Meetings" sub="Every transcript that has been read, searchable by anything that was said." actions={<><Button variant="outline" onClick={exportCsv} disabled={!list.length}>Export CSV</Button>{canEdit && <Link href="/app/new/" className={btnPrimary}>Add a meeting</Link>}</>} />
      <RoleNote need="edit" />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] lg:gap-3">
        <Field label="Search" className="col-span-2 lg:col-span-1"><input data-search type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Words, people, tasks" className={`${fieldCls} !rounded-full !bg-card`} /></Field>
        <Field label="Show"><select value={f.show} onChange={(e) => { set({ show: e.target.value as MeetingFilter["show"] }); setSel([]); }} className={`${fieldCls} !rounded-full !bg-card`}><option value="active">Current</option><option value="starred">Starred</option><option value="archived">Archived</option></select></Field>
        <Field label="Series"><select value={f.series} onChange={(e) => set({ series: e.target.value })} className={`${fieldCls} !rounded-full !bg-card`}><option value="">All series</option>{seriesList(s).map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Sort"><select value={f.sort} onChange={(e) => set({ sort: e.target.value as MeetingFilter["sort"] })} className={`${fieldCls} !rounded-full !bg-card`}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title</option><option value="calls">Most open calls</option></select></Field>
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
        <ul className="sheet mt-3 divide-y divide-border overflow-hidden">
          {list.map((m) => {
            const a = m.items.filter((i) => i.kind === "action");
            const late = a.filter((i) => !i.done && i.due && i.due < todayFor(s, m)).length;
            return (
              <li key={m.id} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 px-2 py-3 sm:px-3 lg:grid-cols-[auto_5rem_minmax(0,1fr)_17rem_auto] lg:items-center lg:gap-x-5", sel.includes(m.id) && "bg-marker/10")}>
                {canEdit ? <label className="flex h-11 w-9 items-center justify-center"><input type="checkbox" className="h-5 w-5 accent-[var(--foreground)]" checked={sel.includes(m.id)} onChange={(e) => setSel(e.target.checked ? [...sel, m.id] : sel.filter((x) => x !== m.id))} /><span className="sr-only">Select {m.title}</span></label> : <span />}
                <p aria-hidden className="hidden text-center leading-none lg:block"><span className="block font-display text-3xl font-extrabold tabular-nums">{Number(m.date.slice(8, 10))}</span><span className="font-mono text-[10px] text-muted-foreground">{formatDate(m.date).split(" ").slice(2).join(" ")}</span></p>
                <div className="min-w-0">
                  <Link href={meetingHref(m.id)} className={cn(linkCls, "break-words font-display text-[1.1rem] leading-snug")}>{m.title}</Link>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"><span>{formatDate(m.date)}</span>{m.series && <span>· {m.series}</span>}<span>· {a.filter((i) => i.done).length}/{a.length} actions done</span>
                    {openCalls(m) > 0 && <Chip tone="amber">{openCalls(m)} {openCalls(m) === 1 ? "needs" : "need"} a call</Chip>}{late > 0 && <Chip tone="marker">{late} overdue</Chip>}{m.archived && <Chip>Archived</Chip>}{m.isSample && <SampleChip />}</p>
                </div>
                <Tape mini lines={parseTranscript(m.transcript).lines} items={m.items} className="col-start-2 mt-2 lg:col-start-auto lg:mt-0" />
                {canEdit ? <button type="button" aria-pressed={m.starred} aria-label={`Star ${m.title}`} onClick={() => act((x) => toggleStar(x, m.id))} className={cn("col-start-3 row-start-1 inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted lg:col-start-auto lg:row-start-auto", m.starred ? "text-signal" : "text-muted-foreground")}><Icon name="star" filled={m.starred} /></button> : <span />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
