"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, IconCopy } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Dialog, Empty, Field, fieldCls, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { addItem, applyReading, deleteMeeting, itemsPrint, mergeReading, saveTranscriptEdit, setArchived, toggleStar, updateDetails, type Reading } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { allowed, todayFor } from "@/lib/db";
import { carriedOver, peopleFor, seriesList, statusOf } from "@/lib/derive";
import { download, slug } from "@/lib/download";
import { buildDrafts } from "@/lib/email";
import { toCsv, toIcs, toMarkdown } from "@/lib/export";
import { encodeShare, summaryOf } from "@/lib/share";
import { MAX_CHARS, parseTranscript } from "@/lib/transcript";
import type { Item, Meeting } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { DraftCard, NothingSent } from "./draft-card";
import { LongText } from "./long-text";
import { DateInput, ItemCard } from "./item-card";
import { meetingHref, RoleNote, SampleChip, StatusChip } from "./parts";
import { ReaderStatus } from "./reader-status";
import { TranscriptView } from "./transcript-view";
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
  const today = todayFor(s, m);
  const canEdit = allowed(s, "edit") && !m.archived;
  const actions = m.items.filter((i) => i.kind === "action");
  const decisions = m.items.filter((i) => i.kind === "decision");
  const drafts = buildDrafts(m, s.settings);
  const earlier = carriedOver(s, m);
  const [sel, setSel] = useState<{ id: string; line: number; tick: number } | null>(() => {
    const it = m.items.find((i) => i.id === focus);
    return it ? { id: it.id, line: it.evidence[0].line, tick: 1 } : null;
  });
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) document.getElementById(`it-${focus}`)?.scrollIntoView({ block: "center" }); }, [focus]);
  const showLine = (id: string, line: number) => {
    setSel((x) => ({ id, line, tick: (x?.tick ?? 0) + 1 }));
    if (window.innerWidth < 1024) pane.current?.scrollIntoView({ block: "start" });
  };
  const lineSets = { ev: new Set(m.items.flatMap((i) => i.evidence.map((e) => e.line))), on: new Set(sel ? [sel.line] : []) };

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

  const list = (items: Item[], noun: string) => items.length === 0 ? (
    <Empty title={`No ${noun} found`} body={`Nothing in this transcript was read as ${noun === "actions" ? "an action" : "a decision"}. Add one from any line.`} action={canEdit ? <Button variant="outline" onClick={() => { setDraft({ ...draft, kind: noun === "actions" ? "action" : "decision" }); setDialog("add"); }}>Add from a line</Button> : undefined} />
  ) : (
    <ul className="space-y-3">{items.map((it, i) => <ItemCard key={it.id} item={it} m={m} n={i + 1} people={people} today={today} lineTime={(l) => parsed.lines[l - 1]?.time} active={sel?.id === it.id} onEvidence={showLine} />)}</ul>
  );

  return (
    <>
      <PageHeader title={m.title} sub={`${formatDate(m.date)}${m.series ? ` · ${m.series}` : ""} · ${actions.length} actions, ${decisions.length} decisions`}
        actions={<>
          {allowed(s, "edit") && <Button variant="outline" aria-pressed={m.starred} onClick={() => act((x) => toggleStar(x, m.id))}><Icon name="star" size={16} filled={m.starred} />{m.starred ? "Starred" : "Star"}</Button>}
          {canEdit && <Button variant="outline" onClick={openEdit}>Edit details</Button>}
          {allowed(s, "edit") && <Button variant="outline" onClick={() => act((x) => setArchived(x, [m.id], !m.archived), m.archived ? "Restored. Approvals need a fresh check." : "Archived", true)}><Icon name="archive" size={16} />{m.archived ? "Restore" : "Archive"}</Button>}
          <Button variant="outline" onClick={() => setDialog("share")}><Icon name="share" size={16} />Share</Button>
          {allowed(s, "admin") && <Button variant="ghost" onClick={() => setDialog("delete")}>Delete</Button>}
        </>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">{m.isSample && <SampleChip />}<span className="font-mono text-[11px] text-muted-foreground">Read by: {m.engine.label}{m.engine.dropped ? `, ${m.engine.dropped} unverifiable item(s) dropped` : ""}</span></div>
      {m.archived && <Note tone="amber" className="mb-3">This meeting is archived and read-only. Restore it to change anything; approvals then need a fresh check.</Note>}
      <RoleNote need="edit" />
      <nav aria-label="Meeting sections" className="no-print mb-4 flex flex-wrap gap-1 border-b border-border pb-2">
        {TABS.map(([t, label]) => <Link key={t} href={meetingHref(m.id, t)} replace scroll={false} aria-current={tab === t ? "page" : undefined} className={cn("inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm", tab === t ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted")}>{label}{t === "actions" ? ` ${actions.length}` : t === "decisions" ? ` ${decisions.length}` : t === "emails" ? ` ${drafts.length}` : ""}</Link>)}
      </nav>

      {(tab === "actions" || tab === "decisions") && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <div className="min-w-0 space-y-3">
            <div className="no-print flex flex-wrap gap-2">
              {canEdit && <Button variant="outline" onClick={() => { setDraft({ ...draft, kind: tab === "actions" ? "action" : "decision", line: sel?.line ?? draft.line }); setDialog("add"); }}><Icon name="plus" size={16} />Add from a line</Button>}
              <Button variant="ghost" onClick={() => download(`${name}.csv`, toCsv(m.items, m.title, m.date), "text/csv")}>CSV</Button>
              <Button variant="ghost" onClick={() => download(`${name}.md`, toMarkdown(m.items, m.title, m.date), "text/markdown")}>Markdown</Button>
              <Button variant="ghost" onClick={ics}>Calendar (.ics)</Button>
              <Button variant="ghost" onClick={() => window.print()}>Print or PDF</Button>
            </div>
            {list(tab === "actions" ? actions : decisions, tab)}
            {tab === "actions" && earlier.length > 0 && (
              <section aria-labelledby="earlier-h">
                <h2 id="earlier-h" className="mb-2 mt-4 text-xl">Still open from earlier meetings in this series</h2>
                <ul className="space-y-2">{earlier.map((r) => <li key={r.key}><Card bar="var(--amber)"><Link href={meetingHref(r.m.id, "actions", r.it.id)} className={`${linkCls} text-sm`}>{r.it.text}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{r.it.owner ?? "No owner"} · {formatDate(r.m.date)} <StatusChip status={statusOf(r.it, r.today)} due={r.it.due} /></p></Card></li>)}</ul>
              </section>
            )}
          </div>
          <div ref={pane} data-print-flow className="min-w-0 scroll-mt-16 lg:sticky lg:top-16 lg:self-start">
            <h2 className="kicker mb-2">Transcript</h2>
            <TranscriptView lines={parsed.lines} evidenceLines={lineSets.ev} selected={lineSets.on} scrollTo={sel} />
          </div>
        </div>
      )}
      {tab === "emails" && (
        <div className="max-w-3xl">
          <NothingSent />
          {actions.some((a) => !a.owner) && <Note tone="amber" className="mt-3">Actions without an owner: {actions.filter((a) => !a.owner).length}. No email covers them yet.</Note>}
          {drafts.length === 0 ? <div className="mt-4"><Empty title="No drafts yet" body="A draft appears for each person once an action has an owner." /></div> : <ul className="mt-4 space-y-4">{drafts.map((d) => <DraftCard key={d.owner} m={m} d={d} />)}</ul>}
        </div>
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
          <Field label="Date" hint="Dates already read stay as they are. Read the transcript again to recalculate them."><input type="date" value={details.date} onChange={(e) => setDetails({ ...details, date: e.target.value })} className={fieldCls} /></Field>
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
            <label className="block"><span className="kicker mb-1 block">Due</span><DateInput id="add-due" value={draft.due} onCommit={(v) => setDraft((d) => ({ ...d, due: v }))} className={fieldCls} /></label>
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
