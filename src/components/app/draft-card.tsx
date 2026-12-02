"use client";
import Link from "next/link";
import { useState } from "react";
import { IconCheck, IconCopy, IconDownload, IconFlag, IconLock } from "@/components/kit/icons";
import { Button, Card, Confirm, fieldCls, linkCls, Note } from "@/components/kit/ui";
import { useToast } from "@/components/kit/toast";
import { addAudit, decideDraft, keepDraft, releasable, replaceDraft, saveDraft } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed, MAX_BODY } from "@/lib/db";
import { download, slug } from "@/lib/download";
import { buildEml, type Draft } from "@/lib/email";
import type { Meeting } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { LongText } from "./long-text";
import { DraftChip, meetingHref } from "./parts";
import { useAct, useWorkspace } from "./workspace";

export const NothingSent = () => (
  <Note className="flex gap-2"><IconLock className="mt-0.5 shrink-0" width={16} height={16} /><span><b className="text-foreground">Nothing is sent from here.</b> Copy and .eml unlock only after a manager or the admin approves a draft. If the text or the actions behind it change, the approval is withdrawn.</span></Note>
);

/** Shows and edits the saved draft directly: every keystroke is stored, so there is nothing to lose. */
export function DraftCard({ m, d, showMeeting }: { m: Meeting; d: Draft; showMeeting?: boolean }) {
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

  return (
    <li>
      <Card bar={d.status === "approved" ? "var(--ok)" : d.status === "rejected" ? "var(--muted-foreground)" : "var(--amber)"}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="break-words text-lg">{d.owner}</h2><DraftChip d={d} />
          <span className="font-mono text-[11px] text-muted-foreground">{d.itemIds.length} action{d.itemIds.length === 1 ? "" : "s"}{d.edited ? " · edited by hand" : ""}</span>
        </div>
        {showMeeting && <Link href={meetingHref(m.id, "emails")} className={`${linkCls} text-sm`}>{m.title}, {formatDate(m.date)}</Link>}
        <p className="mt-1 text-xs text-muted-foreground">To: {d.to || "no address in a pasted transcript, add it in your mail app"}</p>
        {d.status === "approved" && d.approvedBy && <p className="mt-1 text-xs text-ok">Approved by {d.approvedBy}{d.approvedAt ? `, ${formatDate(d.approvedAt.slice(0, 10))}` : ""}</p>}
        {blocked && (
          <ul className="mt-3 space-y-1.5" aria-label="Blocking questions">
            {d.blockers.map((b) => <li key={b} className="flex gap-2 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber"><IconFlag className="mt-0.5 shrink-0" width={16} height={16} /><span><b>Fix before approving.</b> {b}</span></li>)}
          </ul>
        )}
        {d.stale && canEdit && (
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => act((x) => keepDraft(x, m.id, d.owner), "Your text is kept", true)}>Keep my text</Button>
            <Button variant="ghost" onClick={() => setReplacing(true)}>Replace with fresh text</Button>
          </div>
        )}
        <label htmlFor={`s-${id}`} className="kicker mt-3 block">Subject</label>
        <input id={`s-${id}`} readOnly={!canEdit} value={d.subject} onChange={(e) => edit({ subject: e.target.value })} className={`${fieldCls} mt-1 print:hidden`} />
        <p className="hidden break-words text-sm print:block">{d.subject}</p>
        <label htmlFor={`b-${id}`} className="kicker mt-3 block">Message</label>
        <LongText id={`b-${id}`} printId="print-body" readOnly={!canEdit} value={d.body} limit={MAX_BODY} onValue={(body) => edit({ body })} rows={11} aria-describedby={`c-${id}`} className={`${fieldCls} mt-1 font-mono text-[12.5px] leading-relaxed`} />
        <p id={`c-${id}`} className="no-print mt-1 text-xs text-muted-foreground">{d.body.length.toLocaleString("en-GB")} of {MAX_BODY.toLocaleString("en-GB")} characters{d.body.length > MAX_BODY ? ". Longer than the limit as generated: you can trim it, not add to it." : ""}</p>
        <div className="no-print mt-3 flex flex-wrap items-center gap-2">
          {d.status !== "approved" ? (
            <Button disabled={blocked || !canDecide} onClick={() => act((x) => decideDraft(x, m.id, d.owner, "approved", d.print), `Draft for ${d.owner} approved`)}><IconCheck />Approve this draft</Button>
          ) : (
            <><Button variant="marker" onClick={copy}><IconCopy />Copy text</Button><Button variant="outline" onClick={eml}><IconDownload />Save as .eml</Button></>
          )}
          {canDecide && !m.archived && d.status !== "rejected" && <Button variant="ghost" onClick={() => act((x) => decideDraft(x, m.id, d.owner, "rejected", d.print), `Draft for ${d.owner} rejected`, true)}>Reject</Button>}
          {canDecide && !m.archived && d.status === "rejected" && <Button variant="ghost" onClick={() => act((x) => decideDraft(x, m.id, d.owner, "pending", d.print), "Draft reopened")}>Reopen</Button>}
          {canEdit && d.edited && !d.stale && <Button variant="ghost" onClick={() => setReplacing(true)}>Replace with fresh text</Button>}
        </div>
        {!canDecide && <p className="mt-2 text-xs text-muted-foreground">Approval needs a manager or the admin.</p>}
      </Card>
      <Confirm open={replacing} onClose={() => setReplacing(false)} title="Replace your text?" yes="Replace my text" onYes={() => act((x) => replaceDraft(x, m.id, d.owner), "Draft rebuilt from the meeting", true)}>
        <p>Your hand-written subject and message for {d.owner} are replaced with text built from the current actions. You can undo straight afterwards.</p>
      </Confirm>
    </li>
  );
}
