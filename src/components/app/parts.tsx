"use client";
import { useRouter } from "next/navigation";
import { Chip, Confirm, Note } from "@/components/kit/ui";
import { formatDate } from "@/lib/dates";
import { allowed, ROLE_LABEL, me, type Permission } from "@/lib/db";
import type { ItemStatus } from "@/lib/derive";
import type { Draft } from "@/lib/email";
import { resetWorkspace } from "@/lib/use-db";
import { useWorkspace } from "./workspace";

export const meetingHref = (id: string, tab?: string, item?: string) => `/app/meeting/?id=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ""}${item ? `&item=${encodeURIComponent(item)}` : ""}`;
export function StatusChip({ status, due }: { status: ItemStatus; due?: string | null }) {
  const tone = status === "done" ? "ok" : status === "overdue" ? "marker" : status === "needs a call" || status === "due soon" ? "amber" : "plain";
  const label = { "needs a call": "Needs your call", overdue: "Overdue", "due soon": "Due soon", open: "Open", done: "Done" }[status];
  return <Chip tone={tone}>{label}{due ? ` · ${formatDate(due).replace(/ \d{4}$/, "")}` : ""}</Chip>;
}
export const DraftChip = ({ d }: { d: Draft }) => <Chip tone={d.status === "approved" ? "ok" : d.status === "rejected" ? "plain" : "amber"}>{d.status === "approved" ? "Approved" : d.status === "rejected" ? "Rejected" : "Waiting for approval"}</Chip>;
export const SampleChip = () => <Chip>Sample data</Chip>;

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Confirm open={open} onClose={onClose} title="Reset the demo workspace?" yes="Reset everything" onYes={() => { resetWorkspace(); router.replace("/signin/"); }}>
      <p>Every meeting you added, your hand-written drafts, approvals, team changes and settings in this browser are removed, and the sample workspace comes back. This cannot be undone.</p>
    </Confirm>
  );
}
export function RoleNote({ need }: { need: Permission }) {
  const { s } = useWorkspace();
  if (allowed(s, need)) return null;
  const role = me(s)?.role;
  return <Note className="no-print mb-4">You are signed in as <b>{role ? ROLE_LABEL[role] : "a guest"}</b>, so {need === "approve" ? "approving drafts is not available" : need === "edit" ? "this workspace is read-only" : "only the admin can change this"}. Sign out and pick another sample person to try it.</Note>;
}
