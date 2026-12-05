"use client";
import { useRouter } from "next/navigation";
import { Chip, Confirm, Note } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { allowed, ROLE_LABEL, me, type Permission } from "@/lib/db";
import type { ItemStatus } from "@/lib/derive";
import type { Draft } from "@/lib/email";
import { openAmbiguities, type Item } from "@/lib/types";
import { resetWorkspace } from "@/lib/use-db";
import { useWorkspace } from "./workspace";

export const meetingHref = (id: string, tab?: string, item?: string) => `/app/meeting/?id=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ""}${item ? `&item=${encodeURIComponent(item)}` : ""}`;
/** Names exactly what a person still has to decide, instead of a generic "needs a call". */
export function callLabel(it?: Item) {
  const f = new Set(it ? openAmbiguities(it).map((a) => a.field) : []);
  return f.has("owner") && f.has("due") ? "Owner and date unclear" : f.has("owner") ? "Owner unclear" : f.has("due") ? "Date unclear" : "Needs a call";
}
export function StatusChip({ status, due, item }: { status: ItemStatus; due?: string | null; item?: Item }) {
  const tone = status === "done" ? "ok" : status === "overdue" ? "marker" : status === "needs a call" || status === "due soon" ? "amber" : "plain";
  const label = { "needs a call": callLabel(item), overdue: "Overdue", "due soon": "Due soon", open: "Open", done: "Done" }[status];
  return <Chip tone={tone}>{label}{due ? ` · ${shortDate(due)}` : ""}</Chip>;
}
export const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
/** Initials on a disc; a dashed amber ring means nobody has been named. */
export function Avatar({ name, size = 28, className }: { name: string | null; size?: number; className?: string }) {
  return <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-mono font-semibold", name ? "bg-foreground text-background" : "border border-dashed border-amber text-amber", className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>{name ? initials(name) : "?"}</span>;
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
