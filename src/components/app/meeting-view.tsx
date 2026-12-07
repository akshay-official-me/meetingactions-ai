"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Icon, IconCopy } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Dialog, Empty, Field, fieldCls, linkCls, Note } from "@/components/kit/ui";
import { addItem, applyReading, deleteMeeting, itemsPrint, mergeReading, saveTranscriptEdit, setArchived, toggleStar, updateDetails, type Reading } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { carriedOver, peopleFor, seriesList, statusOf } from "@/lib/derive";
import { download, slug } from "@/lib/download";
import { buildDrafts } from "@/lib/email";
import { toCsv, toIcs, toMarkdown } from "@/lib/export";
import { encodeShare, summaryOf } from "@/lib/share";
import { MAX_CHARS, parseTranscript } from "@/lib/transcript";
import type { Item, Meeting } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { NothingSent } from "./draft-card";
import { Drafts } from "./drafts";
import { LongText } from "./long-text";
import { DatePicker } from "./date-picker";
import { Marked } from "./marked";
import { meetingHref, RoleNote, SampleChip, StatusChip } from "./parts";
import { ReaderStatus } from "./reader-status";
import { useReader } from "./use-reader";
import { useAct, useWorkspace } from "./workspace";

const TABS = [["actions", "Actions"], ["decisions", "Decisions"], ["emails", "Emails"], ["transcript", "Transcript"], ["history", "History"]] as const;
const NEW_ITEM = { line: 1, kind: "action" as Item["kind"], text: "", owner: "", due: "" };

export function MeetingView({ m, tab: asked, focus }: { m: Meeting; tab: string; focus: string | null }) {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const tab = TABS.some(([t]) => t === asked) ? asked : "actions";
  const parsed = useMemo(() => parseTranscript(m.transcript), [m.transcript]);
  const people = peopleFor(s, parsed.speakers);
  const canEdit = allowed(s, "edit") && !m.archived;
  const actions = m.items.filter((i) => i.kind === "action");
  const decisions = m.items.filter((i) => i.kind === "decision");
  const drafts = buildDrafts(m, s.settings);
  const earlier = carriedOver(s, m);
  useEffect(() => { if (focus) setTimeout(() => document.getElementById(`it-${focus}`)?.scrollIntoView({ block: "center" }), 350); }, [focus]);

  const [dialog, setDialog] = useState<"" | "edit" | "delete" | "share" | "add">("");
  const [details, setDetails] = useState({ title: m.title, series: m.series, date: m.date });
  const [draft, setDraft] = useState(NEW_ITEM);
  const openEdit = () => { setDetails({ title: m.title, series: m.series, date: m.date }); setDialog("edit"); };
  const shareText = dialog === "share" ? encodeShare(summaryOf(m)) : null;
  const link = shareText && typeof window !== "undefined" ? `${window.location.origin}/share/#d=${shareText}` : "";
  const name = slug(m.title);
  const ics = () => {
    const rows = actions.filter((a) => a.due && !a.done).map((a) => ({ id: `${m.id}-${a.id}`, text: a.text, owner: a.owner, due: a.due!, meeting: m.title }));
    if (!rows.length) return toast("No open action has a due date yet.", { bad: true });
    download(`${name}.ics`, toIcs(rows, new Date().toISOString()), "text/calendar");
  };

  const empty = (noun: string) => (
    <Empty title={`No ${noun} found`} body={`Nothing in this transcript was read as ${noun === "actions" ? "an action" : "a decision"}. Add one from any line.`} action={canEdit ? <Button variant="outline" onClick={() => { setDraft({ ...draft, kind: noun === "actions" ? "action" : "decision" }); setDialog("add"); }}>Add from a line</Button> : undefined} />
  );
  const shown = tab === "decisions" ? decisions : actions;
  const quiet = "!px-3 text-muted-foreground hover:text-foreground";

  return (
    <>
      <div className="mb-4">
        <p className="kicker flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{formatDate(m.date)}{m.series ? ` · ${m.series}` : ""} · {actions.length} actions, {decisions.length} decisions</span>
          {m.isSample && <SampleChip />}
        </p>
        <h1 className="mt-1.5 max-w-3xl break-words text-3xl sm:text-[2.6rem] sm:leading-[1.05]">{m.title}</h1>
        <div className="no-print -ml-3 mt-1 flex flex-wrap items-center">
          {allowed(s, "edit") && <Button variant="ghost" className={quiet} aria-pressed={m.starred} onClick={() => act((x) => toggleStar(x, m.id))}><Icon name="star" size={16} filled={m.starred} />{m.starred ? "Starred" : "Star"}</Button>}
          {canEdit && <Button variant="ghost" className={quiet} onClick={openEdit}>Edit details</Button>}
          {allowed(s, "edit") && <Button variant="ghost" className={quiet} onClick={() => act((x) => setArchived(x, [m.id], !m.archived), m.archived ? "Restored. Approvals need a fresh check." : "Archived", true)}><Icon name="archive" size={16} />{m.archived ? "Restore" : "Archive"}</Button>}
          <Button variant="ghost" className={quiet} onClick={() => setDialog("share")}><Icon name="share" size={16} />Share</Button>
          {allowed(s, "admin") && <Button variant="ghost" className={quiet} onClick={() => setDialog("delete")}>Delete</Button>}
          <span className="px-3 font-mono text-[10px] text-muted-foreground">Read by: {m.engine.label}{m.engine.dropped ? `, ${m.engine.dropped} unverifiable item(s) dropped` : ""}</span>
        </div>
      </div>
      {m.archived && <Note tone="amber" className="mb-3">This meeting is archived and read-only. Restore it to change anything; approvals then need a fresh check.</Note>}
      <RoleNote need="edit" />
      <nav aria-label="Meeting sections" className="no-print rail-x mb-5 flex gap-1 overflow-x-auto border-b border-border sm:gap-4">
        {TABS.map(([t, label]) => <Link key={t} href={meetingHref(m.id, t)} replace scroll={false} aria-current={tab === t ? "page" : undefined} className={cn("relative inline-flex min-h-12 min-w-11 shrink-0 items-center justify-center gap-1.5 px-2 text-sm", tab === t ? "font-semibold after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-full after:bg-marker" : "text-muted-foreground hover:text-foreground")}>{label}{t === "actions" ? ` ${actions.length}` : t === "decisions" ? ` ${decisions.length}` : t === "emails" ? ` ${drafts.length}` : ""}</Link>)}
      </nav>

      {(tab === "actions" || tab === "decisions") && (
        <>
          <div className="no-print rail-x -mx-1 mb-4 flex items-center gap-1 overflow-x-auto px-0.5 py-1 [&>*]:shrink-0 sm:flex-wrap">
            {canEdit && <Button variant="outline" onClick={() => { setDraft({ ...draft, kind: tab === "actions" ? "action" : "decision" }); setDialog("add"); }}><Icon name="plus" size={16} />Add from a line</Button>}
            <span className="kicker ml-auto hidden px-2 sm:block">Take it with you</span>
            <Button variant="ghost" className={quiet} onClick={() => download(`${name}.csv`, toCsv(m.items, m.title, m.date), "text/csv")}>CSV</Button>
            <Button variant="ghost" className={quiet} onClick={() => download(`${name}.md`, toMarkdown(m.items, m.title, m.date), "text/markdown")}>Markdown</Button>
            <Button variant="ghost" className={quiet} onClick={ics}>Calendar (.ics)</Button>
            <Button variant="ghost" className={quiet} onClick={() => window.print()}>Print or PDF</Button>
          </div>
          <Marked key={`${m.id}-${tab}`} m={m} items={shown} focus={focus}
            before={shown.length === 0 ? empty(tab) : undefined}
            after={tab === "actions" && earlier.length > 0 ? (
              <section aria-labelledby="earlier-h" className="mt-8">
                <h2 id="earlier-h" className="mb-2 text-lg">Still open from earlier meetings in this series</h2>
                <ul className="space-y-2">{earlier.map((r) => <li key={r.key}><Card bar={statusOf(r.it, r.today) === "overdue" ? "var(--marker)" : "var(--amber)"}><Link href={meetingHref(r.m.id, "actions", r.it.id)} className={`${linkCls} -my-2 text-sm`}>{r.it.text}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{r.it.owner ?? "No owner"} · {formatDate(r.m.date)} <StatusChip status={statusOf(r.it, r.today)} due={r.it.due} item={r.it} /></p></Card></li>)}</ul>
              </section>
            ) : undefined} />
        </>
      )}
      {tab === "emails" && (
        <>
          <div className="mb-5"><NothingSent /></div>
          {actions.some((a) => !a.owner) && <Note tone="amber" className="mb-4">Actions without an owner: {actions.filter((a) => !a.owner).length}. No email covers them yet.</Note>}
          {drafts.length === 0 ? <Empty title="No drafts yet" body="A draft appears for each person once an action has an owner." /> : <Drafts rows={drafts.map((d) => ({ m, d }))} />}
        </>
      )}
      {tab === "transcript" && <TranscriptTab m={m} canEdit={canEdit} />}
      {tab === "history" && (
        <ol className="max-w-3xl space-y-2">
          {s.audit.filter((a) => a.meeting === m.id).reverse().map((a) => <li key={a.id}><Card><p className="break-words text-sm">{a.detail}</p><p className="font-mono text-[11px] text-muted-foreground">{formatDate(a.at.slice(0, 10))} {a.at.slice(11, 16)} UTC · {a.actor} · {a.type}</p></Card></li>)}
          {!s.audit.some((a) => a.meeting === m.id) && <li><Empty title="No history yet" body="Changes to this meeting are listed here." /></li>}
        </ol>
      )}

      <Dialog open={dialog === "edit"} onClose={() => setDialog("")} title="Meeting details">
        <form onSubmit={(e) => { e.preventDefault(); if (act((x) => updateDetails(x, m.id, details), "Saved", true)) setDialog(""); }} className="space-y-3">
          <Field label="Title"><input value={details.title} maxLength={120} onChange={(e) => setDetails({ ...details, title: e.target.value })} className={fieldCls} /></Field>
          <Field label="Series"><input value={details.series} maxLength={80} list="series-e" onChange={(e) => setDetails({ ...details, series: e.target.value })} className={fieldCls} /></Field>
          <datalist id="series-e">{seriesList(s).map((x) => <option key={x} value={x} />)}</datalist>
          <Field label="Date" hint="Dates already read stay as they are. Read the transcript again to recalculate them."><DatePicker label="Meeting date" value={details.date} onCommit={(v) => setDetails({ ...details, date: v })} className="w-full !rounded-lg" /></Field>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDialog("")}>Cancel</Button><Button type="submit">Save details</Button></div>
        </form>
      </Dialog>
      <Dialog open={dialog === "add"} onClose={() => setDialog("")} title="Add from a transcript line">
        <form onSubmit={(e) => { e.preventDefault(); if (act((x) => addItem(x, m.id, { ...draft, owner: draft.owner || null, due: draft.due || null }), "Added", true)) { setDraft(NEW_ITEM); setDialog(""); } }} className="space-y-3">
          <Field label="Type"><select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Item["kind"] })} className={fieldCls}><option value="action">Action</option><option value="decision">Decision</option></select></Field>
          <Field label="Evidence line"><select value={draft.line} onChange={(e) => setDraft({ ...draft, line: Number(e.target.value) })} className={fieldCls}>{parsed.lines.map((l) => <option key={l.n} value={l.n}>{`${l.n}. ${l.speaker ? `${l.speaker}: ` : ""}${l.text}`.slice(0, 90)}</option>)}</select></Field>
          <Note>&ldquo;{parsed.lines[draft.line - 1]?.text}&rdquo;</Note>
          <Field label={draft.kind === "action" ? "What has to happen" : "What was decided"}><LongText printId="print-add" rows={2} limit={300} value={draft.text} onValue={(text) => setDraft((d) => ({ ...d, text }))} className={fieldCls} /></Field>
          {draft.kind === "action" && <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Owner"><select value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} className={fieldCls}><option value="">Not assigned</option>{people.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <div><span className="kicker mb-1 block">Due</span><DatePicker id="add-due" label="Due date" value={draft.due} from={m.date} clearable empty="No date" onCommit={(v) => setDraft((d) => ({ ...d, due: v }))} className="w-full" /></div>
          </div>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDialog("")}>Close</Button><Button type="submit">Add item</Button></div>
        </form>
      </Dialog>
      <Dialog open={dialog === "share"} onClose={() => setDialog("")} title="Share a read-only summary" wide>
        {shareText ? <>
          <p className="text-sm">Anyone with this link can read the title, date, decisions, actions, owner names and due dates. The transcript, quotes and email addresses are not included. The summary travels inside the link: it is a snapshot and cannot be switched off later.</p>
          <input readOnly aria-label="Share link" value={link} onFocus={(e) => e.target.select()} className={`${fieldCls} mt-3 font-mono text-xs`} />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button variant="marker" onClick={async () => { try { await navigator.clipboard.writeText(link); toast("Link copied"); } catch { toast("Copy blocked. Select the link and copy it.", { bad: true }); } }}><IconCopy />Copy link</Button>
            <a href={`/share/#d=${shareText}`} target="_blank" rel="noopener" className={linkCls}>Open preview</a>
          </div>
        </> : <p className="text-sm">This meeting is too large to fit in a link. Export it as Markdown instead.</p>}
      </Dialog>
      <Confirm open={dialog === "delete"} onClose={() => setDialog("")} title="Delete this meeting?" yes="Delete meeting" onYes={() => { if (act((x) => deleteMeeting(x, m.id), "Meeting deleted", true)) router.push("/app/meetings/"); }}>
        <p>“{m.title}”, its actions and any hand-written drafts are removed. You can undo straight afterwards.</p>
      </Confirm>
    </>
  );
}

function TranscriptTab({ m, canEdit }: { m: Meeting; canEdit: boolean }) {
  const act = useAct();
  const reader = useReader();
  const [agree, setAgree] = useState<{ reading: Reading; lost: string[] } | null>(null);
  const [discard, setDiscard] = useState(false);
  const text = m.transcriptEdit ?? m.transcript;
  const dirty = m.transcriptEdit !== undefined;
  const reread = (useRules = false) => {
    const start = latest().meetings[m.id];
    if (!start) return;
    const transcript = start.transcriptEdit ?? start.transcript;
    reader.run(transcript, start.date, (r) => {
      const reading: Reading = { transcript, ...r, from: itemsPrint(start) };
      const now = latest().meetings[m.id];
      if (!now) return;
      const lost = mergeReading(now.items, r.items, transcript).lost;
      if (lost.length) setAgree({ reading, lost });
      else act((x) => applyReading(x, m.id, reading), "Read again. Your choices were kept.", true);
    }, useRules);
  };
  return (
    <div className="max-w-3xl">
      <Field label="Transcript" hint={`Edits are saved as you type. Actions only change when you read it again. ${text.length.toLocaleString("en-GB")} of ${MAX_CHARS.toLocaleString("en-GB")} characters.`}>
        <LongText printId="print-transcript" readOnly={!canEdit || reader.busy} value={text} limit={MAX_CHARS} rows={18} spellCheck={false} onValue={(v) => act((x) => saveTranscriptEdit(x, m.id, v))} className={`${fieldCls} font-mono text-[12.5px] leading-relaxed`} />
      </Field>
      {dirty && <Note tone="amber" className="mt-2">Unread edits: the actions and drafts still reflect the earlier text.</Note>}
      <ReaderStatus r={reader} onRetry={() => reread()} onRules={() => reread(true)} />
      {canEdit && <div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => reread()} disabled={reader.busy}>{dirty ? "Read edited text" : "Read again"}</Button>{dirty && <Button variant="ghost" onClick={() => setDiscard(true)}>Discard edits</Button>}</div>}
      <Confirm open={!!agree} onClose={() => setAgree(null)} title="Some of your changes cannot carry over" yes="Replace and drop them" onYes={() => act((x) => applyReading(x, m.id, agree!.reading, agree!.lost), "Read again", true)}>
        <p>The lines behind these items changed, so your choices on them would be lost:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">{agree?.lost.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </Confirm>
      <Confirm open={discard} onClose={() => setDiscard(false)} title="Discard your transcript edits?" yes="Discard edits" onYes={() => act((x) => saveTranscriptEdit(x, m.id, null), "Edits discarded", true)}>
        <p>The text goes back to the version that was last read. You can undo straight afterwards.</p>
      </Confirm>
    </div>
  );
}
