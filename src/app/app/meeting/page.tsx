"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MeetingView } from "@/components/app/meeting-view";
import { useWorkspace } from "@/components/app/workspace";
import { Empty, linkCls } from "@/components/kit/ui";

export default function MeetingPage() {
  const { s } = useWorkspace();
  const q = useSearchParams();
  const id = q.get("id") ?? "";
  if (!Object.hasOwn(s.meetings, id)) return <Empty title="Meeting not found" body="It may have been deleted, or the link is from another browser." action={<Link href="/app/meetings/" className={linkCls}>Back to meetings</Link>} />;
  return <MeetingView key={id} m={s.meetings[id]} tab={q.get("tab") ?? "actions"} focus={q.get("item")} />;
}
