"use client";
import { useMemo, useState } from "react";
import { buildDrafts } from "@/lib/email";
import { download, slug } from "@/lib/download";
import { formatDate } from "@/lib/dates";
import { toCsv, toMarkdown } from "@/lib/export";
import { parseTranscript } from "@/lib/transcript";
import { openAmbiguities, type Workspace } from "@/lib/types";
import { actions } from "@/lib/workspace";
import { cn } from "@/lib/cn";
import { Audit } from "./audit";
import { Emails } from "./emails";
import { ItemCard } from "./item-card";
import { IconDownload, IconQuote } from "./kit/icons";
import { Button, Chip } from "./kit/ui";
import { TranscriptView } from "./transcript-view";

type Tab = "actions" | "decisions" | "emails" | "audit";

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "amber" | "ok" }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <p className="kicker">{label}</p>
      <p className={cn("mt-1 font-display text-3xl font-bold leading-none tabular-nums", tone === "amber" && "text-amber", tone === "ok" && "text-ok")}>{value}</p>
    </div>
  );
}

export function Results({ w, onEdit }: { w: Workspace; onEdit: () => void }) {
  const items = w.items!;
  const parsed = useMemo(() => parseTranscript(w.transcript), [w.transcript]);
  const [tab, setTab] = useState<Tab>("actions");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sel, setSel] = useState<{ id: string; line: number; tick: number } | null>(null);
  const [showTx, setShowTx] = useState(false);

  const drafts = buildDrafts(items, w.drafts, w.title || "the meeting", w.meetingDate, w.isSample);
  const acts = items.filter((i) => i.kind === "action");
  const decs = items.filter((i) => i.kind === "decision");
  const needs = acts.filter((i) => openAmbiguities(i).length > 0);
  const unowned = acts.filter((i) => !i.owner).length;
  const evidenceLines = useMemo(() => new Set(items.flatMap((i) => i.evidence.map((e) => e.line))), [items]);
  const selected = useMemo(() => new Set(sel ? items.find((i) => i.id === sel.id)?.evidence.map((e) => e.line) ?? [] : []), [sel, items]);
  const pick = (id: string, line: number) => {
    setSel({ id, line, tick: Date.now() });
    setShowTx(true);
    if (window.matchMedia("(max-width: 1023px)").matches) setTimeout(() => document.getElementById("transcript")?.scrollIntoView({ block: "start" }), 0);
  };
  const lineTime = (n: number) => parsed.lines[n - 1]?.time;
  const doExport = (kind: "csv" | "md") => {
    const base = slug(w.title || "meeting") + "-actions";
    if (kind === "csv") download(`${base}.csv`, toCsv(items, w.title || "Meeting", w.meetingDate), "text/csv");
    else download(`${base}.md`, toMarkdown(items, w.title || "Meeting", w.meetingDate), "text/markdown");
    actions.note("export", `Exported ${kind === "csv" ? "CSV" : "Markdown"} (${items.length} items, spreadsheet-formula and Markdown-injection safe)`);
  };

  const tabs: [Tab, string, number][] = [["actions", "Actions", acts.length], ["decisions", "Decisions", decs.length], ["emails", "Emails", drafts.length], ["audit", "Audit", w.audit.length]];
  const shownActs = onlyOpen ? needs : acts;
  const approved = drafts.filter((d) => d.status === "approved").length;

  return (
    <section aria-labelledby="res-h" className="rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="kicker">{w.isSample ? "Sample meeting, fictional company" : "Your meeting"}</p>
          <h1 id="res-h" className="mt-1 break-words text-2xl sm:text-3xl">{w.title || "Untitled meeting"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatDate(w.meetingDate)} · {parsed.lines.length} transcript lines · {parsed.speakers.length} speakers</p>
        </div>
        <Button variant="outline" onClick={onEdit}>Edit transcript</Button>
      </div>
      {w.engine && (
        <p className="mt-3 text-sm text-muted-foreground">
          <Chip tone={w.engine.mode === "rules" ? "plain" : "marker"} className="mr-2">{w.engine.mode === "rules" ? "Rule-based" : "AI + verified"}</Chip>
          {w.engine.label}{w.engine.note ? `. Reason: ${w.engine.note}` : ""}{w.engine.dropped ? `. ${w.engine.dropped} suggested item${w.engine.dropped === 1 ? " was" : "s were"} dropped because the quote was not in the transcript` : ""}.
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Actions" value={acts.length} />
        <Stat label="Need your call" value={needs.length} tone={needs.length ? "amber" : "ok"} />
        <Stat label="Decisions" value={decs.length} />
        <Stat label="Emails approved" value={`${approved}/${drafts.length}`} tone={drafts.length && approved === drafts.length ? "ok" : undefined} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="min-w-0">
          <div role="tablist" aria-label="Results" className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted p-1">
            {tabs.map(([id, label, count]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}
                className={cn("min-h-11 flex-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold", tab === id ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground")}>
                {label} <span className="font-mono text-[11px]">{count}</span>
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-4">
            {tab === "actions" && (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} className="size-5 accent-[var(--marker)]" />
                    Only the {needs.length} that need my call
                  </label>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => doExport("csv")}><IconDownload />CSV</Button>
                    <Button variant="outline" onClick={() => doExport("md")}><IconDownload />Markdown</Button>
                  </div>
                </div>
                {shownActs.length === 0 ? <p className="py-8 text-sm text-muted-foreground">{onlyOpen ? "Nothing needs your call. Every owner and date is settled." : "No action items found. The rule-based reader only knows common wording; try your own AI key for looser transcripts."}</p> : (
                  <ol className="space-y-3">{shownActs.map((it) => <ItemCard key={it.id} item={it} n={acts.indexOf(it) + 1} speakers={parsed.speakers} lineTime={lineTime} active={sel?.id === it.id} onEvidence={pick} />)}</ol>
                )}
              </>
            )}
            {tab === "decisions" && (decs.length === 0 ? <p className="py-8 text-sm text-muted-foreground">No decisions found.</p> : <ol className="space-y-3">{decs.map((it, i) => <ItemCard key={it.id} item={it} n={i + 1} speakers={parsed.speakers} lineTime={lineTime} active={sel?.id === it.id} onEvidence={pick} />)}</ol>)}
            {tab === "emails" && <Emails drafts={drafts} items={items} title={w.title || "the meeting"} date={w.meetingDate} unowned={unowned} />}
            {tab === "audit" && <Audit events={w.audit} />}
          </div>
        </div>

        <aside id="transcript" aria-label="Transcript" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-base"><IconQuote className="mr-1.5 inline -translate-y-px" width={16} height={16} />Transcript</h2>
            <Button variant="ghost" className="lg:hidden" aria-expanded={showTx} onClick={() => setShowTx((v) => !v)}>{showTx ? "Hide" : "Show"}</Button>
          </div>
          <div className={cn(showTx ? "block" : "hidden", "lg:block")}>
            <TranscriptView lines={parsed.lines} evidenceLines={evidenceLines} selected={selected} scrollTo={sel ? { line: sel.line, tick: sel.tick } : null} />
          </div>
        </aside>
      </div>
    </section>
  );
}
