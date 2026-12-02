"use client";
import { useState } from "react";
import { DraftCard, NothingSent } from "@/components/app/draft-card";
import { RoleNote } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Button, Empty, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { draftQueue } from "@/lib/derive";

export default function Approvals() {
  const { s } = useWorkspace();
  const [status, setStatus] = useState("pending");
  const [q, setQ] = useState("");
  // A card stays on screen after you decide it, until you change the filter, so the result is visible.
  const [kept, setKept] = useState<string[]>([]);
  const all = draftQueue(s);
  const key = (x: (typeof all)[number]) => `${x.m.id}:${x.d.owner}`;
  const fresh = all.filter((x) => (!status || x.d.status === status) && (!q || `${x.d.owner} ${x.m.title} ${x.d.subject} ${x.d.body}`.toLowerCase().includes(q.trim().toLowerCase())));
  const add = fresh.map(key).filter((k) => !kept.includes(k));
  if (add.length) setKept([...kept, ...add]);
  const rows = all.filter((x) => fresh.includes(x) || kept.includes(key(x)));
  const filter = (fn: () => void) => { fn(); setKept([]); };
  return (
    <>
      <PageHeader title="Approvals" sub="Follow-up drafts from current meetings. Each one is checked again at the moment you approve or copy it." />
      <NothingSent />
      <div className="mt-3"><RoleNote need="approve" /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => filter(() => setQ(e.target.value))} placeholder="Person, meeting, words" className={fieldCls} /></Field>
        <Field label="Status"><select value={status} onChange={(e) => filter(() => setStatus(e.target.value))} className={fieldCls}><option value="pending">Waiting for approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All drafts</option></select></Field>
      </div>
      {rows.length === 0 ? (
        <div className="mt-4"><Empty title={status === "pending" && !q ? "Nothing waiting" : "No drafts match"} body="Drafts appear for each person once an action has an owner." action={<Button variant="outline" onClick={() => filter(() => { setStatus(""); setQ(""); })}>Show all drafts</Button>} /></div>
      ) : (
        <ul className="mt-4 max-w-3xl space-y-4">{rows.map((x) => <DraftCard key={key(x)} m={x.m} d={x.d} showMeeting />)}</ul>
      )}
    </>
  );
}
