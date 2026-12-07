"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { emptyState } from "@/lib/db";
import { download } from "@/lib/download";
import { buildDraft, buildEml } from "@/lib/email";
import { SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from "@/lib/sample";
import type { DraftState, Item, Meeting } from "@/lib/types";
import { asks, DAYS, first, type Picks } from "./demo";

const SETTINGS = emptyState().settings;
const OWNERS = ["Marcus Webb", "Tom Okafor"];
const act = "min-h-11 rounded-full border border-foreground/30 px-4 text-sm font-semibold hover:border-foreground/80 disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-45";

/** Two real follow-ups from the sample: one ready to approve, one held until a vague date is settled. */
export function Letters({ items, picks }: { items: Item[]; picks: Picks }) {
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [copied, setCopied] = useState("");
  const meeting: Meeting = { id: "landing", title: SAMPLE_TITLE, series: "", date: SAMPLE_DATE, transcript: SAMPLE_TRANSCRIPT, isSample: true, items, engine: { mode: "rules", label: "Rules" }, drafts, archived: false, starred: false, createdAt: SAMPLE_DATE };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
      {OWNERS.map((owner, k) => {
        const d = buildDraft(meeting, owner, SETTINGS);
        const approved = d.status === "approved";
        const held = items.find((i) => i.owner === owner && asks(i, "due") && i.ambiguities.some((a) => a.code === "due-vague"));
        const copy = async () => { try { await navigator.clipboard.writeText(`${d.subject}\n\n${d.body}`); setCopied(owner); } catch { setCopied("failed:" + owner); } };
        return (
          <article key={owner} aria-label={`Follow-up to ${owner}`} className={cn("sheet relative p-5 sm:p-7", k === 0 ? "lg:-rotate-[0.6deg]" : "lg:mt-10 lg:rotate-[0.6deg]")}>
            <p className="break-words font-mono text-xs text-muted-foreground">To {d.to || owner}</p>
            <h3 className="mt-1.5 border-b border-foreground pb-3 text-lg leading-snug">{d.subject}</h3>
            <div className="relative">
              <p className="mt-3 whitespace-pre-wrap break-words font-record text-[1.02rem] leading-relaxed">{d.body}</p>
              {approved && <p className="stamp pointer-events-none absolute -bottom-1 right-1 rounded-md border-[3px] border-ok px-3 py-1 font-display text-2xl font-extrabold text-ok">Approved</p>}
            </div>
            <div className="mt-5 border-t border-border pt-4">
              {d.blockers.length > 0 && held && (
                <div className="mb-3 rounded-xl bg-amber/10 px-3.5 py-3 text-sm text-amber">
                  <p><b>Held.</b> {first(owner)} said legal will not reply before &ldquo;next week&rdquo;. Pick a day to release it.</p>
                  <div role="group" aria-label="Pick the due date" className="mt-2 flex flex-wrap gap-1.5">{DAYS.map((day) => <button key={day} type="button" onClick={() => picks.due(held.id, day)} className="min-h-11 rounded-full border border-amber/60 bg-paper px-3.5 text-[13px] font-semibold hover:border-amber">{shortDate(day)}</button>)}</div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={approved || d.blockers.length > 0} onClick={() => setDrafts((x) => ({ ...x, [owner]: { status: "approved", approvedPrint: d.print } }))} className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40">{approved ? "Approved" : "Approve"}</button>
                <button type="button" className={act} disabled={!approved} onClick={copy}>Copy text</button>
                <button type="button" className={act} disabled={!approved} onClick={() => download(`follow-up-${first(owner).toLowerCase()}.eml`, buildEml(d), "message/rfc822")}>Save .eml</button>
              </div>
              <p role="status" className="mt-2 text-xs text-muted-foreground">{copied === owner && approved ? "Copied. Paste it into your own mail app." : copied === "failed:" + owner ? "Your browser did not allow copying. Save the .eml file instead." : approved ? "Released to you. This page sends nothing." : d.blockers.length ? "Copy and save unlock after approval." : "A person approves before it can be copied or saved."}</p>
            </div>
          </article>
        );
      })}
    </div>
  );
}
