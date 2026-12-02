"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DateInput } from "@/components/app/item-card";
import { meetingHref, RoleNote, StatusChip } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { bulk, setDone, setDue, setOwner, type Ref, type Result } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { allowed, type State } from "@/lib/db";
import { actionRows, filterRows, NOBODY, peopleFor, seriesList, type ActionFilter } from "@/lib/derive";
import { download } from "@/lib/download";
import { csvCell, toIcs } from "@/lib/export";

const CLEAR: ActionFilter = { q: "", owner: "", status: "", series: "", sort: "due" };
const STATUSES = [["", "Any status"], ["unfinished", "Unfinished"], ["needs a call", "Needs your call"], ["overdue", "Overdue"], ["due soon", "Due soon"], ["open", "Open"], ["done", "Done"]];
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
  return (
    <>
      <PageHeader title="Actions" sub="Every action from current meetings in one place." actions={<><Button variant="outline" onClick={csv} disabled={!rows.length}>Export CSV</Button><Button variant="outline" onClick={ics} disabled={!rows.length}>Calendar (.ics)</Button></>} />
      <RoleNote need="edit" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Search" className="sm:col-span-2 lg:col-span-1"><input data-search type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Task, owner, quote" className={fieldCls} /></Field>
        <Field label="Status"><select value={f.status} onChange={(e) => set({ status: e.target.value as ActionFilter["status"] })} className={fieldCls}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Owner"><select value={f.owner} onChange={(e) => set({ owner: e.target.value })} className={fieldCls}><option value="">Anyone</option>{[...new Set(all.map((r) => r.it.owner ?? NOBODY))].sort().map((o) => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Series"><select value={f.series} onChange={(e) => set({ series: e.target.value })} className={fieldCls}><option value="">All series</option>{seriesList(s).map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Sort"><select value={f.sort} onChange={(e) => set({ sort: e.target.value as ActionFilter["sort"] })} className={fieldCls}><option value="due">Due date</option><option value="owner">Owner</option><option value="meeting">Newest meeting</option><option value="task">Task</option></select></Field>
      </div>
      {canEdit && rows.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={picked.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.key) : [])} />Select all shown</label>
          {picked.length > 0 && <>
            <span className="font-mono text-xs text-muted-foreground" role="status">{picked.length} selected</span>
            <Button variant="outline" onClick={() => apply("Marked done", (x, r) => setDone(x, r, true))}>Mark done</Button>
            <Button variant="ghost" onClick={() => apply("Reopened", (x, r) => setDone(x, r, false))}>Reopen</Button>
            <select aria-label="Assign selected to" value="" onChange={(e) => { const o = e.target.value; if (o) apply(`Assigned to ${o}`, (x, r) => setOwner(x, r, o)); }} className={cn(fieldCls, "w-auto max-w-full")}><option value="">Assign to…</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
            <label className="flex items-center gap-2 text-sm"><span>New due date</span><DateInput id="bulk-due" value={due} onCommit={setDueValue} className={cn(fieldCls, "w-auto")} /></label>
            <Button variant="outline" disabled={!due} onClick={() => apply("Due date set", (x, r) => setDue(x, r, due))}>Set date</Button>
          </>}
        </div>
      )}
      <p className="mt-3 font-mono text-xs text-muted-foreground" role="status">{rows.length} of {all.length} actions</p>
      {rows.length === 0 ? (
        <div className="mt-2"><Empty title="No actions match" body="Try other words or clear the filters." action={<Button variant="outline" onClick={() => setF(CLEAR)}>Clear filters</Button>} /></div>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.key}><Card bar={r.status === "done" ? "var(--ok)" : r.status === "needs a call" || r.status === "overdue" ? "var(--amber)" : "var(--foreground)"} className="flex items-start gap-3">
              {canEdit && <label className="flex min-h-11 min-w-6 items-center"><input type="checkbox" className="h-5 w-5" checked={sel.includes(r.key)} onChange={(e) => setSel(e.target.checked ? [...sel, r.key] : sel.filter((x) => x !== r.key))} /><span className="sr-only">Select {r.it.text}</span></label>}
              <div className="min-w-0 flex-1">
                <Link href={meetingHref(r.m.id, "actions", r.it.id)} className={cn(linkCls, "break-words", r.it.done && "line-through")}>{r.it.text}</Link>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={r.status} due={r.it.due} /><span>{r.it.owner ?? "No owner"}</span><span>· {r.m.title}</span></p>
              </div>
              {canEdit && <Button variant="ghost" aria-label={`${r.it.done ? "Reopen" : "Mark done"}: ${r.it.text}`} onClick={() => act((x) => setDone(x, { m: r.m.id, i: r.it.id }, !r.it.done), r.it.done ? "Reopened" : "Marked done", true)}>{r.it.done ? "Reopen" : "Done"}</Button>}
            </Card></li>
          ))}
        </ul>
      )}
    </>
  );
}
