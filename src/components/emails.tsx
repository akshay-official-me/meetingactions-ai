"use client";
import { useState } from "react";
import { buildEml, generateDraft, hashText, type Draft } from "@/lib/email";
import { download, slug } from "@/lib/download";
import { actions } from "@/lib/workspace";
import type { Item } from "@/lib/types";
import { IconCheck, IconCopy, IconDownload, IconFlag, IconLock, IconMail } from "./kit/icons";
import { Button, Chip, fieldCls } from "./kit/ui";

function DraftCard({ d, items, title, date }: { d: Draft; items: Item[]; title: string; date: string }) {
  const [subject, setSubject] = useState(d.subject);
  const [body, setBody] = useState(d.body);
  const [copied, setCopied] = useState(false);
  // When the underlying items change the generated text changes: show the new text unless the person is mid-edit.
  const [seen, setSeen] = useState(d.hash);
  if (seen !== d.hash) { setSeen(d.hash); setSubject(d.subject); setBody(d.body); }

  const g = generateDraft(d.owner, items, title, date);
  const commit = (extra: Partial<{ status: "pending" | "approved" | "rejected"; approvedHash: string }>, text: string, type: string) =>
    actions.setDraft(d.owner, { subject: subject !== g.subject ? subject : undefined, body: body !== g.body ? body : undefined, ...extra }, text, type);
  const dirty = subject !== d.subject || body !== d.body;
  const blocked = d.blockers.length > 0;
  const approve = () => commit({ status: "approved", approvedHash: hashText(subject + "\n" + body) }, `Approved the draft to ${d.owner}`, "approve");
  const reject = () => commit({ status: "rejected" }, `Rejected the draft to ${d.owner}`, "reject");
  const saveEdits = () => { if (dirty) commit({ status: "pending" }, `Edited the draft to ${d.owner}${d.status === "approved" ? " (approval withdrawn)" : ""}`, "edit"); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); actions.note("copy", `Copied the approved draft to ${d.owner}`); } catch { /* clipboard blocked */ }
  };
  const eml = () => { download(`${slug(title)}-${slug(d.owner)}.eml`, buildEml({ to: d.to, subject, body }), "message/rfc822"); actions.note("export", `Saved the approved draft to ${d.owner} as .eml (not sent)`); };

  return (
    <li className="ticket p-4 pl-5" style={{ ["--bar" as string]: d.status === "approved" ? "var(--ok)" : d.status === "rejected" ? "var(--muted-foreground)" : "var(--amber)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg">{d.owner}</h2>
        <Chip tone={d.status === "approved" ? "ok" : d.status === "rejected" ? "plain" : "amber"}>{d.status === "approved" ? "Approved" : d.status === "rejected" ? "Rejected" : "Waiting for approval"}</Chip>
        <span className="font-mono text-[11px] text-muted-foreground">{d.itemIds.length} action{d.itemIds.length === 1 ? "" : "s"}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">To: {d.to || "no address in a pasted transcript, add it in your mail app"}</p>
      {blocked && (
        <ul className="mt-3 space-y-1.5" aria-label="Blocking questions">
          {d.blockers.map((b) => <li key={b} className="flex gap-2 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber"><IconFlag className="mt-0.5 shrink-0" width={16} height={16} /><span><b>Fix before approving.</b> {b}</span></li>)}
        </ul>
      )}
      <label htmlFor={`s-${d.owner}`} className="kicker mt-3 block">Subject</label>
      <input id={`s-${d.owner}`} value={subject} onChange={(e) => setSubject(e.target.value)} onBlur={saveEdits} className={`${fieldCls} mt-1`} />
      <label htmlFor={`b-${d.owner}`} className="kicker mt-3 block">Message</label>
      <textarea id={`b-${d.owner}`} value={body} onChange={(e) => setBody(e.target.value)} onBlur={saveEdits} rows={11} className={`${fieldCls} mt-1 font-mono text-[12.5px] leading-relaxed`} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {d.status !== "approved" ? (
          <Button onClick={approve} disabled={blocked}><IconCheck />Approve this draft</Button>
        ) : (
          <>
            <Button variant="marker" onClick={copy}><IconCopy />{copied ? "Copied" : "Copy text"}</Button>
            <Button variant="outline" onClick={eml}><IconDownload />Save as .eml</Button>
          </>
        )}
        {d.status !== "rejected" && <Button variant="ghost" onClick={reject}>Reject</Button>}
        {d.status === "rejected" && <Button variant="ghost" onClick={() => commit({ status: "pending" }, `Reopened the draft to ${d.owner}`, "reopen")}>Reopen</Button>}
      </div>
    </li>
  );
}

export function Emails({ drafts, items, title, date, unowned }: { drafts: Draft[]; items: Item[]; title: string; date: string; unowned: number }) {
  return (
    <div>
      <p className="flex gap-2 rounded-lg border border-border bg-muted px-3 py-2.5 text-sm text-muted-foreground">
        <IconLock className="mt-0.5 shrink-0" width={16} height={16} />
        <span><b className="text-foreground">Nothing is sent from here.</b> Copy and .eml save unlock only after you approve a draft. Edit the text or any action afterwards and the approval is withdrawn. You send it from your own mail app.</span>
      </p>
      {unowned > 0 && (
        <p className="mt-3 flex gap-2 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2.5 text-sm text-amber"><IconFlag className="mt-0.5 shrink-0" width={16} height={16} /><span>{unowned} action{unowned === 1 ? " has" : "s have"} no owner yet, so no email is drafted for {unowned === 1 ? "it" : "them"}. Assign an owner in the Actions tab.</span></p>
      )}
      {drafts.length === 0 ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><IconMail />No drafts yet. Drafts appear once an action has an owner.</p>
      ) : (
        <ul className="mt-4 space-y-4">{drafts.map((d) => <DraftCard key={d.owner} d={d} items={items} title={title} date={date} />)}</ul>
      )}
    </div>
  );
}
