"use client";
import { useState } from "react";
import { Avatar, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Chip, Confirm, Dialog, Empty, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { inviteMember, removeMember, setRole } from "@/lib/actions";
import { allowed, ROLE_LABEL, type Member, type Role } from "@/lib/db";
import { actionRows } from "@/lib/derive";
import { cn } from "@/lib/cn";

const ROLES = Object.keys(ROLE_LABEL) as Role[];
// What each role may do, in the order Read, Edit, Approve, Team.
const CAN: Record<Role, { has: boolean[]; label: string }> = {
  admin: { has: [true, true, true, true], label: "Everything, including the team" },
  manager: { has: [true, true, true, false], label: "Edit and approve drafts" },
  member: { has: [true, true, false, false], label: "Edit, no approving" },
  viewer: { has: [true, false, false, false], label: "Read only" },
};
const EMPTY = { name: "", email: "", role: "member" as Role };
export default function Team() {
  const { s } = useWorkspace();
  const act = useAct();
  const [inviting, setInviting] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [q, setQ] = useState("");
  const admin = allowed(s, "team");
  const rows = actionRows(s);
  const list = s.members.filter((m) => !q || `${m.name} ${m.email} ${ROLE_LABEL[m.role]}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <PageHeader title="Team" sub="Roles are a demo: they are enforced in this browser only, with no server behind them." actions={admin ? <Button onClick={() => setInviting(true)}>Invite member</Button> : undefined} />
      <RoleNote need="admin" />
      <dl className="mb-5 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r) => <div key={r} className="bg-card px-4 py-3"><dt className="flex items-baseline justify-between gap-2 font-display font-semibold">{ROLE_LABEL[r]}<span className="font-mono text-[11px] font-normal text-muted-foreground">{s.members.filter((m) => m.role === r).length}</span></dt><dd className="mt-1 flex gap-1" aria-label={CAN[r].label}>{["Read", "Edit", "Approve", "Team"].map((w, i) => <span key={w} aria-hidden className={cn("rounded-md px-1.5 py-0.5 font-mono text-[10px]", CAN[r].has[i] ? "bg-marker/20 font-semibold" : "text-muted-foreground line-through")}>{w}</span>)}<span className="sr-only">{CAN[r].label}</span></dd></div>)}
      </dl>
      <Field label="Search" className="max-w-sm"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or role" className={fieldCls} /></Field>
      {list.length === 0 ? <div className="mt-3"><Empty title="Nobody matches" body="Try other words." action={<Button variant="outline" onClick={() => setQ("")}>Clear search</Button>} /></div> : (
        <ul className="sheet mt-3 divide-y divide-border">
          {list.map((m) => {
            const open = rows.filter((r) => !r.it.done && r.it.owner === m.name).length;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                <Avatar name={m.name} size={40} />
                <div className="min-w-0 flex-1 basis-40"><p className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold leading-tight">{m.name}{m.id === s.me && <Chip tone="ok">You</Chip>}{m.status === "invited" && <Chip tone="amber">Invited</Chip>}</p><p className="break-all text-xs text-muted-foreground">{m.email}</p></div>
                <p className="flex items-center gap-2 text-xs text-muted-foreground sm:w-40"><span aria-hidden className="inline-flex gap-0.5">{Array.from({ length: Math.min(open, 8) }, (_, i) => <i key={i} className="h-3.5 w-1.5 rounded-sm bg-marker" />)}{open === 0 && <i className="h-3.5 w-1.5 rounded-sm bg-border" />}</span>{open} open {open === 1 ? "action" : "actions"}</p>
                {admin ? <div className="flex w-full items-center gap-2 sm:w-[17rem] sm:justify-end">
                  <select aria-label={`Role of ${m.name}`} value={m.role} onChange={(e) => act((x) => setRole(x, m.id, e.target.value as Role), "Role changed", true)} className={`${fieldCls} min-w-0 flex-1 sm:max-w-[11rem]`}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                  <span className="flex w-[5.5rem] shrink-0 justify-end">{m.id !== s.me && <Button variant="ghost" aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m)}>Remove</Button>}</span>
                </div> : <span className="text-sm font-medium sm:w-[17rem] sm:text-right">{ROLE_LABEL[m.role]}</span>}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={inviting} onClose={() => setInviting(false)} title="Invite a member">
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (act((x) => inviteMember(x, form), "Added as invited. No email is sent in this demo.", true)) { setForm(EMPTY); setInviting(false); } }} className="space-y-3">
          <Field label="Name"><input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldCls} /></Field>
          <Field label="Email"><input type="email" value={form.email} maxLength={120} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldCls} /></Field>
          <Field label="Role"><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className={fieldCls}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setInviting(false)}>Close</Button><Button type="submit">Add member</Button></div>
        </form>
      </Dialog>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.name}?`} yes="Remove member" onYes={() => act((x) => removeMember(x, removing!.id), "Member removed", true)}>
        <p>They lose access in this demo. Actions assigned to their name stay assigned.</p>
      </Confirm>
    </>
  );
}
