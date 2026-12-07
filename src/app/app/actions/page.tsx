"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DatePicker } from "@/components/app/date-picker";
import { Avatar, meetingHref, RoleNote, StatusChip } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { IconCheck } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { bulk, setDone, setDue, setOwner, type Ref, type Result } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { allowed, type State } from "@/lib/db";
import { actionRows, filterRows, NOBODY, peopleFor, seriesList, type ActionFilter, type Row } from "@/lib/derive";
import { download } from "@/lib/download";
import { csvCell, toIcs } from "@/lib/export";

const CLEAR: ActionFilter = { q: "", owner: "", status: "", series: "", sort: "due" };
const STATUSES = [["", "Any status"], ["unfinished", "Unfinished"], ["needs a call", "Needs your call"], ["overdue", "Overdue"], ["due soon", "Due soon"], ["open", "Open"], ["done", "Done"]];
const BUCKETS = [["overdue", "Overdue", "bg-marker"], ["needs a call", "Waiting on a call", "bg-amber"], ["due soon", "Due soon", "bg-amber"], ["open", "On track", "bg-foreground"], ["done", "Done", "bg-ok"]] as const;

export default function Actions() {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const q = useSearchParams();
  const asked = q.get("status") ?? "unfinished";
  const [f, setF] = useState<ActionFilter>({ ...CLEAR, status: STATUSES.some(([v]) => v === asked) ? (asked as ActionFilter["status"]) : "unfinished" });
  const [sel, setSel] = useState<string[]>([]);
  const [due, setDueValue] = useState("");
  const all = actionRows(s);
  const rows = filterRows(all, f);
  const picked = rows.filter((r) => sel.includes(r.key));
  const canEdit = allowed(s, "edit");
  const set = (p: Partial<ActionFilter>) => setF({ ...f, ...p });
  const people = peopleFor(s);
  const apply = (word: string, fn: (x: State, r: Ref) => Result) => {
    const refs = picked.map((r) => ({ m: r.m.id, i: r.it.id }));
    let n = 0, skipped = 0;
    if (act((x) => { const out = bulk(x, refs, fn); n = out.changed; skipped = out.skipped; return out; }, "Updated", true)) { toast(`${word}: ${n} action${n === 1 ? "" : "s"}${skipped ? `, ${skipped} skipped` : ""}`); setSel([]); }
  };
  const chosen = () => (picked.length ? picked : rows);
  const csv = () => download("actions.csv", [["Task", "Owner", "Due", "Status", "Meeting", "Meeting date", "Evidence lines"], ...chosen().map((r) => [r.it.text, r.it.owner ?? "", r.it.due ?? "", r.status, r.m.title, r.m.date, r.it.evidence.map((e) => e.line).join(" ")])].map((x) => x.map(csvCell).join(",")).join("\r\n"), "text/csv");
  const ics = () => {
    const d = chosen().filter((r) => r.it.due && !r.it.done);
    if (!d.length) return toast("No open action in this list has a due date.", { bad: true });
    download("actions.ics", toIcs(d.map((r) => ({ id: `${r.m.id}-${r.it.id}`, text: r.it.text, owner: r.it.owner, due: r.it.due!, meeting: r.m.title })), new Date().toISOString()), "text/calendar");
  };
  // Sorted by date, the ledger reads in the order a person would work it; other sorts stay one flat list.
  const groups = f.sort === "due" ? BUCKETS.map(([k, label, dot]) => ({ label, dot, rows: rows.filter((r) => r.status === k) })).filter((g) => g.rows.length) : [{ label: "", dot: "", rows }];
  const filter = `${fieldCls} !rounded-full !bg-card`;

  const row = (r: Row) => (
    <li key={r.key} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 px-2 py-2.5 sm:px-3 md:grid-cols-[auto_minmax(0,1fr)_10.5rem_12rem_auto] md:items-center md:gap-x-4", sel.includes(r.key) && "bg-marker/10")}>
      {canEdit ? <label className="flex h-11 w-9 items-center justify-center"><input type="checkbox" className="h-5 w-5 accent-[var(--foreground)]" checked={sel.includes(r.key)} onChange={(e) => setSel(e.target.checked ? [...sel, r.key] : sel.filter((x) => x !== r.key))} /><span className="sr-only">Select {r.it.text}</span></label> : <span />}
      <div className="min-w-0">
        <Link href={meetingHref(r.m.id, "actions", r.it.id)} className={cn(linkCls, "break-words font-display text-[1.02rem] leading-snug", r.it.done && "text-muted-foreground line-through")}>{r.it.text}</Link>
        <p className="break-words text-xs text-muted-foreground">{r.m.title} · line {r.it.evidence[0].line}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs md:hidden"><Avatar name={r.it.owner} size={22} />{r.it.owner ?? "No owner"}<StatusChip status={r.status} due={r.it.due} item={r.it} /></p>
      </div>
      <p className="hidden min-w-0 items-center gap-2 text-sm md:flex"><Avatar name={r.it.owner} /><span className={cn("min-w-0 break-words", !r.it.owner && "text-amber")}>{r.it.owner ?? "No owner"}</span></p>
      <p className="hidden flex-col items-start gap-1 md:flex"><span className="text-sm font-medium tabular-nums">{r.it.due ? shortDate(r.it.due) : "No date"}</span>{r.status !== "open" && <StatusChip status={r.status} item={r.it} />}</p>
      {canEdit ? <button type="button" aria-label={`${r.it.done ? "Reopen" : "Mark done"}: ${r.it.text}`} onClick={() => act((x) => setDone(x, { m: r.m.id, i: r.it.id }, !r.it.done), r.it.done ? "Reopened" : "Marked done", true)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted"><span aria-hidden className={cn("flex h-7 w-7 items-center justify-center rounded-full border-2", r.it.done ? "border-ok bg-ok text-background" : "border-foreground/30 text-foreground/30")}><IconCheck width={15} height={15} strokeWidth={2.6} /></span></button> : <span />}
    </li>
  );

  return (
    <>
      <PageHeader title="Actions" sub="Every action from current meetings in one ledger, each still tied to its line." actions={<><Button variant="outline" onClick={csv} disabled={!rows.length}>Export CSV</Button><Button variant="outline" onClick={ics} disabled={!rows.length}>Calendar (.ics)</Button></>} />
      <RoleNote need="edit" />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] lg:gap-3">
        <Field label="Search" className="col-span-2 lg:col-span-1"><input data-search type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Task, owner, quote" className={filter} /></Field>
        <Field label="Status"><select value={f.status} onChange={(e) => set({ status: e.target.value as ActionFilter["status"] })} className={filter}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Owner"><select value={f.owner} onChange={(e) => set({ owner: e.target.value })} className={filter}><option value="">Anyone</option>{[...new Set(all.map((r) => r.it.owner ?? NOBODY))].sort().map((o) => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Series"><select value={f.series} onChange={(e) => set({ series: e.target.value })} className={filter}><option value="">All series</option>{seriesList(s).map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Sort"><select value={f.sort} onChange={(e) => set({ sort: e.target.value as ActionFilter["sort"] })} className={filter}><option value="due">Due date</option><option value="owner">Owner</option><option value="meeting">Newest meeting</option><option value="task">Task</option></select></Field>
      </div>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        {canEdit && rows.length > 0 && <label className="flex min-h-11 items-center gap-2 pl-3.5 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--foreground)]" checked={picked.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.key) : [])} />Select all shown</label>}
        <p className="ml-auto font-mono text-xs text-muted-foreground" role="status">{rows.length} of {all.length} actions</p>
      </div>
      {canEdit && picked.length > 0 && (
        <div className="rise sticky top-[4.5rem] z-20 mb-3 flex flex-wrap items-center gap-2 rounded-3xl border border-foreground/40 bg-card p-2 pl-4 shadow-[var(--lift)]">
          <span className="font-mono text-xs" role="status">{picked.length} selected</span>
          <Button onClick={() => apply("Marked done", (x, r) => setDone(x, r, true))}>Mark done</Button>
          <Button variant="ghost" onClick={() => apply("Reopened", (x, r) => setDone(x, r, false))}>Reopen</Button>
          <select aria-label="Assign selected to" value="" onChange={(e) => { const o = e.target.value; if (o) apply(`Assigned to ${o}`, (x, r) => setOwner(x, r, o)); }} className={cn(fieldCls, "!w-auto max-w-full !rounded-full")}><option value="">Assign to…</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
          <DatePicker label="New due date" value={due} clearable empty="New due date" onCommit={setDueValue} />
          <Button variant="outline" disabled={!due} onClick={() => apply("Due date set", (x, r) => setDue(x, r, due))}>Set date</Button>
        </div>
      )}
      {rows.length === 0 ? (
        <div className="mt-2"><Empty title="No actions match" body="Try other words or clear the filters." action={<Button variant="outline" onClick={() => setF(CLEAR)}>Clear filters</Button>} /></div>
      ) : (
        <div className="mt-1 space-y-6">
          {groups.map((g) => (
            <section key={g.label || "all"} aria-label={g.label || "Actions"}>
              {g.label && <h2 className="mb-2 flex items-center gap-2 text-base"><i aria-hidden className={cn("h-2.5 w-2.5 rounded-full", g.dot)} />{g.label}<span className="font-mono text-xs font-normal text-muted-foreground">{g.rows.length}</span></h2>}
              <ul className="sheet divide-y divide-border overflow-hidden">{g.rows.map(row)}</ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
