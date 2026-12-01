"use client";
import type { AuditEvent } from "@/lib/types";
import { actions } from "@/lib/workspace";
import { IconTrash } from "./kit/icons";
import { Button, Chip } from "./kit/ui";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function Audit({ events }: { events: AuditEvent[] }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">Every extraction, edit, approval and export, newest first. It lives in this browser only and is lost if you clear it.</p>
      <ol className="mt-4 divide-y divide-border rounded-lg border border-border bg-card" aria-label="Audit log">
        {[...events].reverse().map((e, i) => (
          <li key={e.at + i} className="grid gap-x-3 gap-y-1 px-3 py-2.5 sm:grid-cols-[9.5rem_6rem_1fr]">
            <time dateTime={e.at} className="font-mono text-[11px] text-muted-foreground">{fmt(e.at)}</time>
            <span><Chip tone={e.type === "approve" ? "ok" : e.type === "reject" ? "amber" : "plain"}>{e.type}</Chip></span>
            <span className="min-w-0 break-words text-sm">{e.detail}</span>
          </li>
        ))}
        {events.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">Nothing yet.</li>}
      </ol>
      <Button variant="outline" className="mt-4" onClick={() => { if (confirm("Delete the saved transcript, results and audit log from this browser?")) actions.wipe(); }}><IconTrash />Delete all saved data</Button>
    </div>
  );
}
