"use client";
import { useRef, useState } from "react";
import { useAISettings } from "@/lib/ai-settings";
import { isIso } from "@/lib/dates";
import { extractRules } from "@/lib/extract";
import { extractWithModel } from "@/lib/model-extract";
import { MAX_CHARS, parseTranscript } from "@/lib/transcript";
import type { Workspace } from "@/lib/types";
import { actions } from "@/lib/workspace";
import { AIModePanel } from "./kit/ai-mode-panel";
import { IconPlay, IconUpload } from "./kit/icons";
import { Button, fieldCls } from "./kit/ui";

export function useRunExtraction() {
  const ai = useAISettings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (w: Pick<Workspace, "transcript" | "meetingDate">) => {
    setError("");
    const parsed = parseTranscript(w.transcript);
    if (parsed.lines.length < 2) { setError("Paste at least two lines of transcript first."); return false; }
    if (!isIso(w.meetingDate)) { setError("Pick the meeting date: due dates like “Friday” are read from it."); return false; }
    setBusy(true);
    try {
      if (ai.config) {
        try {
          const r = await extractWithModel(ai.config, parsed, w.meetingDate);
          actions.setResult(r.items, { mode: "llm", label: `AI model (${ai.config.model}), every quote verified`, dropped: r.dropped });
          return true;
        } catch (e) {
          const msg = e instanceof Error ? e.message.slice(0, 160) : "request failed";
          actions.setResult(extractRules(parsed, w.meetingDate), { mode: "rules", label: "Rule-based reader (the AI request failed)", note: msg });
          setError(`The AI request failed (${msg}). Showing the rule-based result instead.`);
          return true;
        }
      }
      actions.setResult(extractRules(parsed, w.meetingDate), { mode: "rules", label: "Rule-based reader, no AI model" });
      return true;
    } finally { setBusy(false); }
  };
  return { run, busy, error, setError };
}

export function Intake({ w, onDone, ctl }: { w: Workspace; onDone: () => void; ctl: ReturnType<typeof useRunExtraction> }) {
  const file = useRef<HTMLInputElement>(null);
  const over = w.transcript.length > MAX_CHARS;
  const go = async (next: Pick<Workspace, "transcript" | "meetingDate">) => { if (await ctl.run(next)) onDone(); };
  return (
    <section id="intake" aria-labelledby="intake-h" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="ticket p-4 pl-5 sm:p-5 sm:pl-6">
        <h2 id="intake-h" className="text-2xl">Your meeting</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_11rem]">
          <div>
            <label htmlFor="title" className="kicker block">Meeting name</label>
            <input id="title" value={w.title} maxLength={120} onChange={(e) => actions.setMeta({ title: e.target.value })} placeholder="Weekly ops sync" className={`${fieldCls} mt-1`} />
          </div>
          <div>
            <label htmlFor="mdate" className="kicker block">Meeting date</label>
            <input id="mdate" type="date" value={w.meetingDate} onChange={(e) => actions.setMeta({ meetingDate: e.target.value })} className={`${fieldCls} mt-1`} />
          </div>
        </div>
        <label htmlFor="tx" className="kicker mt-4 block">Transcript</label>
        <textarea id="tx" value={w.transcript} onChange={(e) => actions.setMeta({ transcript: e.target.value })} rows={9} spellCheck={false}
          placeholder={"[00:01:12] Priya Nair: Marcus, can you send the revised rota by Thursday?\n[00:01:20] Marcus Webb: Sure, I'll do that."}
          aria-describedby="tx-help" className={`${fieldCls} mt-1 font-mono text-[12.5px] leading-relaxed`} />
        <p id="tx-help" className={`mt-1.5 text-xs ${over ? "text-amber" : "text-muted-foreground"}`}>
          One line per turn: <span className="font-mono">Name: text</span>, optionally with a timestamp. {w.transcript.length.toLocaleString("en-GB")} / {MAX_CHARS.toLocaleString("en-GB")} characters{over ? ", the rest is ignored" : ""}. It stays in this browser unless you use your own AI key.
        </p>
        {ctl.error && <p role="alert" className="mt-3 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber">{ctl.error}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => go(w)} disabled={ctl.busy || !w.transcript.trim()}>{ctl.busy ? "Reading…" : "Find the actions"}</Button>
          <Button variant="outline" onClick={() => file.current?.click()}><IconUpload />Upload .txt</Button>
          <input ref={file} type="file" accept=".txt,.md,text/plain" className="sr-only" tabIndex={-1} aria-label="Upload a transcript text file"
            onChange={async (e) => { const f = e.target.files?.[0]; if (f && f.size < 500_000) actions.setMeta({ transcript: await f.text(), title: w.title || f.name.replace(/\.\w+$/, "") }); e.target.value = ""; }} />
          <Button variant="ghost" onClick={() => actions.setMeta({ transcript: "" })} disabled={!w.transcript}>Clear</Button>
        </div>
      </div>
      <div className="space-y-4"><AIModePanel /></div>
    </section>
  );
}

export function SampleButton({ onRun, ctl }: { onRun: () => void; ctl: ReturnType<typeof useRunExtraction> }) {
  return (
    <Button variant="marker" disabled={ctl.busy} onClick={async () => {
      actions.loadSample();
      const { SAMPLE_TRANSCRIPT, SAMPLE_DATE } = await import("@/lib/sample");
      if (await ctl.run({ transcript: SAMPLE_TRANSCRIPT, meetingDate: SAMPLE_DATE })) onRun();
    }}><IconPlay />Try the 30-second sample</Button>
  );
}
