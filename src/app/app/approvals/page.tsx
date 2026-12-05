"use client";
import { useState } from "react";
import { NothingSent } from "@/components/app/draft-card";
import { Drafts } from "@/components/app/drafts";
import { RoleNote } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Button, Empty, fieldCls, PageHeader } from "@/components/kit/ui";
import { draftQueue } from "@/lib/derive";

export default function Approvals() {
  const { s } = useWorkspace();
  const [status, setStatus] = useState("pending");
  const [q, setQ] = useState("");
  // A draft stays in the list after you decide it, until you change the filter, so the result is visible.
  const [kept, setKept] = useState<string[]>([]);
  const all = draftQueue(s);
  const key = (x: (typeof all)[number]) => `${x.m.id}:${x.d.owner}`;
  const fresh = all.filter((x) => (!status || x.d.status === status) && (!q || `${x.d.owner} ${x.m.title} ${x.d.subject} ${x.d.body}`.toLowerCase().includes(q.trim().toLowerCase())));
  const add = fresh.map(key).filter((k) => !kept.includes(k));
  if (add.length) setKept([...kept, ...add]);
  const rows = all.filter((x) => fresh.includes(x) || kept.includes(key(x)));
  const filter = (fn: () => void) => { fn(); setKept([]); };
  const waiting = all.filter((x) => x.d.status === "pending").length;
  return (
    <>
      <PageHeader title="Approvals" sub={`${waiting} follow-up${waiting === 1 ? "" : "s"} waiting for a yes. Each one is checked again at the moment you approve or copy it.`}
        actions={<div className="flex w-full gap-2 sm:w-auto">
          <label className="block min-w-0 flex-1"><span className="sr-only">Search</span><input data-search type="search" value={q} onChange={(e) => filter(() => setQ(e.target.value))} placeholder="Search drafts" className={`${fieldCls} !rounded-full !bg-card sm:!w-56`} /></label>
          <label className="block"><span className="sr-only">Status</span><select value={status} onChange={(e) => filter(() => setStatus(e.target.value))} className={`${fieldCls} !w-auto max-w-[11rem] !rounded-full !bg-card sm:max-w-none`}><option value="pending">Waiting for approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All drafts</option></select></label>
        </div>} />
      <div className="mb-5 border-y border-border py-3"><NothingSent /></div>
      <RoleNote need="approve" />
      {rows.length === 0 ? <Empty title={status === "pending" && !q ? "Nothing waiting" : "No drafts match"} body="Drafts appear for each person once an action has an owner." action={<Button variant="outline" onClick={() => filter(() => { setStatus(""); setQ(""); })}>Show all drafts</Button>} />
        : <Drafts rows={rows} showMeeting />}
    </>
  );
}
