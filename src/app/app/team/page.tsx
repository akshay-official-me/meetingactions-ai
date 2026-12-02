"use client";
import { useState } from "react";
import { RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Chip, Confirm, Dialog, Empty, Field, fieldCls, Note, PageHeader } from "@/components/kit/ui";
import { inviteMember, removeMember, setRole } from "@/lib/actions";
import { allowed, ROLE_LABEL, type Member, type Role } from "@/lib/db";
import { actionRows } from "@/lib/derive";

const ROLES = Object.keys(ROLE_LABEL) as Role[];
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
      <Note className="mb-3">Admin: everything. Manager: edit and approve drafts. Coordinator: edit, no approving. Viewer: read only.</Note>
      <Field label="Search" className="max-w-sm"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or role" className={fieldCls} /></Field>
      {list.length === 0 ? <div className="mt-3"><Empty title="Nobody matches" body="Try other words." action={<Button variant="outline" onClick={() => setQ("")}>Clear search</Button>} /></div> : (
        <ul className="mt-3 space-y-2">
          {list.map((m) => (
            <li key={m.id}><Card className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 basis-48"><p className="flex flex-wrap items-center gap-2 font-semibold">{m.name}{m.id === s.me && <Chip tone="ok">You</Chip>}{m.status === "invited" && <Chip tone="amber">Invited</Chip>}</p><p className="break-words text-xs text-muted-foreground">{m.email} · {rows.filter((r) => !r.it.done && r.it.owner === m.name).length} open actions</p></div>
              {admin ? <>
                <select aria-label={`Role of ${m.name}`} value={m.role} onChange={(e) => act((x) => setRole(x, m.id, e.target.value as Role), "Role changed", true)} className={`${fieldCls} w-auto max-w-full`}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                {m.id !== s.me && <Button variant="ghost" aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m)}>Remove</Button>}
              </> : <span className="text-sm">{ROLE_LABEL[m.role]}</span>}
            </Card></li>
          ))}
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
