"use client";
import Link from "next/link";
import { useState } from "react";
import { IconCheck, IconCopy, IconDownload, IconFlag, IconLock } from "@/components/kit/icons";
import { Button, Confirm, linkCls } from "@/components/kit/ui";
import { useToast } from "@/components/kit/toast";
import { addAudit, decideDraft, keepDraft, releasable, replaceDraft, saveDraft } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate, shortDate } from "@/lib/dates";
import { allowed, MAX_BODY } from "@/lib/db";
import { download, slug } from "@/lib/download";
import { buildEml, type Draft } from "@/lib/email";
import type { Meeting } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { LongText } from "./long-text";
import { Avatar, DraftChip, meetingHref } from "./parts";
import { useAct, useWorkspace } from "./workspace";

export const NothingSent = () => (
  <p className="flex gap-2.5 text-[13px] leading-snug text-muted-foreground"><IconLock className="mt-px shrink-0" width={16} height={16} /><span><b className="text-foreground">Nothing is sent from here.</b> Copy and .eml unlock only after a manager or the admin approves a draft.<span className="hidden sm:inline"> If the text or the actions behind it change, the approval is withdrawn.</span></span></p>
);

const line = "w-full border-0 border-b border-border bg-transparent px-0 text-foreground hover:border-foreground/50 print:hidden";

/** One follow-up, laid out as the letter it will become, with the lines it was built from beside it. */
export function DraftCard({ m, d, showMeeting, hidden }: { m: Meeting; d: Draft; showMeeting?: boolean; hidden?: boolean }) {
  const { s, update } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const [replacing, setReplacing] = useState(false);
  const canEdit = allowed(s, "edit") && !m.archived;
  const canDecide = allowed(s, "approve");
  const blocked = d.blockers.length > 0;
  const id = `${m.id}-${slug(d.owner)}`;
  const edit = (p: { subject?: string; body?: string }) => act((x) => saveDraft(x, m.id, d.owner, { subject: d.subject, body: d.body, ...p }));
  const released = () => {
    const ok = releasable(latest(), m.id, d.owner, d.print);
    if (!ok) toast("This approval is no longer current. Read the draft again.", { bad: true });
    return ok;
  };
  const note = (detail: string) => update((x) => addAudit(x, m.id, "export", detail));
  const copy = async () => {
    const r = released();
    if (!r) return;
    try { await navigator.clipboard.writeText(`Subject: ${r.subject}\n\n${r.body}`); toast("Copied. Paste it into your mail app."); note(`Copied the approved draft to ${r.owner}`); }
    catch { toast("The browser blocked copying. Select the text and copy it yourself.", { bad: true }); }
  };
  const eml = () => { const r = released(); if (!r) return; download(`${slug(m.title)}-${slug(r.owner)}.eml`, buildEml(r), "message/rfc822"); note(`Saved the approved draft to ${r.owner} as .eml (not sent)`); };
  const built = m.items.filter((i) => d.itemIds.includes(i.id));
  const rows = Math.min(30, d.body.split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 62)), 1));

  return (
    <li className={cn("min-w-0", hidden && "print-show hidden", "print:mb-6")}>
      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_16rem]">
        <article className="ticket rise relative min-w-0 !bg-paper" style={{ ["--bar" as string]: d.status === "approved" ? "var(--ok)" : d.status === "rejected" ? "var(--muted-foreground)" : "var(--amber)" }}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3.5 sm:px-7">
            <Avatar name={d.owner} size={36} />
            <div className="min-w-0 flex-1 basis-40">
              <h2 className="break-words text-xl leading-tight">{d.owner}</h2>
              <p className="break-all text-xs text-muted-foreground">To: {d.to || "no address in a pasted transcript, add it in your mail app"}</p>
            </div>
            <DraftChip d={d} />
          </div>
          <div className="px-4 pb-4 sm:px-7">
            {showMeeting && <Link href={meetingHref(m.id, "emails")} className={`${linkCls} text-xs`}>{m.title}, {formatDate(m.date)}</Link>}
            {blocked && (
              <ul className="mt-3 space-y-1.5" aria-label="Blocking questions">
                {d.blockers.map((b) => <li key={b} className="flex gap-2 rounded-xl bg-amber/10 px-3 py-2 text-[13px] text-amber"><IconFlag className="mt-px shrink-0" width={15} height={15} /><span><b>Fix before approving.</b> {b}</span></li>)}
              </ul>
            )}
            {d.stale && canEdit && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => act((x) => keepDraft(x, m.id, d.owner), "Your text is kept", true)}>Keep my text</Button>
                <Button variant="ghost" onClick={() => setReplacing(true)}>Replace with fresh text</Button>
              </div>
            )}
            <label htmlFor={`s-${id}`} className="kicker mt-3 block">Subject</label>
            <div className="autogrow font-display text-lg font-semibold tracking-tight print:hidden" data-value={d.subject}>
              <textarea id={`s-${id}`} rows={1} readOnly={!canEdit} value={d.subject} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} onChange={(e) => edit({ subject: e.target.value.replace(/[\r\n]+/g, " ") })} className={line} />
            </div>
            <p className="hidden break-words text-sm font-semibold print:block">{d.subject}</p>
            <label htmlFor={`b-${id}`} className="kicker mt-4 block">Message</label>
            <LongText id={`b-${id}`} printId="print-body" readOnly={!canEdit} value={d.body} limit={MAX_BODY} onValue={(body) => edit({ body })} rows={rows} aria-describedby={`c-${id}`} className="letter-body mt-1 block w-full resize-y rounded-lg border border-transparent bg-transparent px-2 py-1 -mx-2 !w-[calc(100%+1rem)] hover:border-border focus:border-border" />
            <p id={`c-${id}`} className="no-print mt-1 text-right font-mono text-[10px] text-muted-foreground">{d.body.length.toLocaleString("en-GB")} of {MAX_BODY.toLocaleString("en-GB")} characters{d.body.length > MAX_BODY ? ". Longer than the limit as generated: you can trim it, not add to it." : ""}{d.edited ? " · edited by hand" : ""}</p>
          </div>
          <footer className="no-print sticky bottom-14 z-10 rounded-b-[0.875rem] border-t border-border bg-paper px-4 py-3 sm:px-7 lg:bottom-0">
            <div className="flex flex-wrap items-center gap-2">
              {d.status !== "approved" ? (
                <Button disabled={blocked || !canDecide} onClick={() => act((x) => decideDraft(x, m.id, d.owner, "approved", d.print), `Draft for ${d.owner} approved`)}><IconCheck />Approve this draft</Button>
              ) : (
                <><Button variant="marker" onClick={copy}><IconCopy />Copy text</Button><Button variant="outline" onClick={eml}><IconDownload />Save as .eml</Button></>
              )}
              {canDecide && !m.archived && d.status !== "rejected" && <Button variant="ghost" onClick={() => act((x) => decideDraft(x, m.id, d.owner, "rejected", d.print), `Draft for ${d.owner} rejected`, true)}>Reject</Button>}
              {canDecide && !m.archived && d.status === "rejected" && <Button variant="ghost" onClick={() => act((x) => decideDraft(x, m.id, d.owner, "pending", d.print), "Draft reopened")}>Reopen</Button>}
              {canEdit && d.edited && !d.stale && <Button variant="ghost" onClick={() => setReplacing(true)}>Replace with fresh text</Button>}
              {d.status === "approved" && d.approvedBy && <span className="stamp ml-auto rounded-md border-2 border-ok px-2.5 py-1 text-center font-mono text-[10px] font-semibold leading-tight text-ok">Signed off<br />{d.approvedBy}{d.approvedAt ? ` · ${shortDate(d.approvedAt.slice(0, 10))}` : ""}</span>}
            </div>
            {!canDecide && <p className="mt-2 text-xs text-muted-foreground">Approval needs a manager or the admin.</p>}
          </footer>
        </article>
        <div role="group" className="no-print min-w-0 xl:pt-1" aria-label={`What the draft to ${d.owner} is built from`}>
          <p className="kicker mb-2">Built from {built.length} action{built.length === 1 ? "" : "s"}</p>
          <ol className="relative space-y-4 border-l border-marker/40 pl-4">
            {built.map((i) => (
              <li key={i.id} className="relative">
                <span aria-hidden className="absolute -left-[1.32rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-marker" />
                <Link href={meetingHref(m.id, "actions", i.id)} className={`${linkCls} !min-h-11 text-left text-sm leading-snug`}>{i.text}</Link>
                <p className="font-mono text-[10px] text-muted-foreground">{i.due ? `Due ${shortDate(i.due)}` : "No due date"}{i.done ? " · done" : ""} · line {i.evidence[0].line}</p>
                <blockquote className="mt-1 font-record text-[0.95rem] italic leading-snug text-muted-foreground">&ldquo;{i.evidence[0].quote}&rdquo;</blockquote>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <Confirm open={replacing} onClose={() => setReplacing(false)} title="Replace your text?" yes="Replace my text" onYes={() => act((x) => replaceDraft(x, m.id, d.owner), "Draft rebuilt from the meeting", true)}>
        <p>Your hand-written subject and message for {d.owner} are replaced with text built from the current actions. You can undo straight afterwards.</p>
      </Confirm>
    </li>
  );
}
