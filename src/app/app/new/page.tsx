"use client";
import { DatePicker } from "@/components/app/date-picker";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { meetingHref, RoleNote } from "@/components/app/parts";
import { ReaderStatus } from "@/components/app/reader-status";
import { useReader } from "@/components/app/use-reader";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { IconPlay, IconUpload } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { LongText } from "@/components/app/long-text";
import { addMeeting, saveCompose } from "@/lib/actions";
import { allowed, type Compose } from "@/lib/db";
import { seriesList } from "@/lib/derive";
import { SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from "@/lib/sample";
import { SERIES_OPS } from "@/lib/seed";
import { MAX_CHARS } from "@/lib/transcript";
import { latest } from "@/lib/use-db";

const SAMPLE: Compose = { title: SAMPLE_TITLE, series: SERIES_OPS, date: SAMPLE_DATE, transcript: SAMPLE_TRANSCRIPT };
export default function NewMeeting() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const reader = useReader();
  const file = useRef<HTMLInputElement>(null);
  // Text waiting to replace what is in the box, until the person agrees.
  const [pending, setPending] = useState<{ next: Compose; word: string } | null>(null);
  const c = s.compose;
  const locked = !allowed(s, "edit") || reader.busy;
  const set = (p: Partial<Compose>) => update((x) => saveCompose(x, p).s);
  const replace = (next: Compose, word: string) => {
    const now = latest().compose;
    const typed = (now.transcript.trim() && now.transcript !== next.transcript && now.transcript !== SAMPLE_TRANSCRIPT) || (now.title.trim() && now.title !== next.title && now.title !== SAMPLE_TITLE);
    if (typed) setPending({ next, word });
    else act((x) => saveCompose(x, next));
  };
  const read = (useRules = false) => {
    const snap = latest().compose;
    reader.run(snap.transcript, snap.date, (r) => {
      let id: string | undefined;
      const ok = act((x) => { const out = addMeeting(x, { ...snap, isSample: snap.transcript === SAMPLE_TRANSCRIPT }, r.items, r.engine); id = out.id; return out; }, "Meeting read");
      if (ok && id) router.push(meetingHref(id));
    }, useRules);
  };
  return (
    <>
      <PageHeader title="New meeting" sub="Paste a transcript. What you type here is saved as you go." />
      <RoleNote need="edit" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card>
          <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
            <Field label="Meeting name"><input disabled={locked} value={c.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Weekly ops sync" className={fieldCls} /></Field>
            <Field label="Meeting date"><DatePicker label="Meeting date" disabled={locked} value={c.date} onCommit={(v) => set({ date: v })} className="w-full !rounded-lg" /></Field>
          </div>
          <Field label="Series (optional)" hint="Meetings in one series show what is still open from last time." className="mt-3">
            <input disabled={locked} value={c.series} maxLength={80} list="series" onChange={(e) => set({ series: e.target.value })} className={fieldCls} /></Field>
          <datalist id="series">{seriesList(s).map((x) => <option key={x} value={x} />)}</datalist>
          <Field label="Transcript" className="mt-3" hint={`One line per turn, "Name: text", timestamps optional. ${c.transcript.length.toLocaleString("en-GB")} of ${MAX_CHARS.toLocaleString("en-GB")} characters. It stays in this browser unless you use your own AI key.`}>
            <LongText printId="print-compose" disabled={locked} value={c.transcript} limit={MAX_CHARS} onValue={(v) => set({ transcript: v })} rows={11} spellCheck={false}
              placeholder={"[00:01:12] Priya Nair: Marcus, can you send the revised rota by Thursday?\n[00:01:20] Marcus Webb: Sure, I'll do that."} className={`${fieldCls} !rounded-xl !bg-paper !pl-5 font-record !text-[1.02rem] leading-relaxed shadow-[inset_3px_0_0_color-mix(in_oklab,var(--marker)_55%,transparent)]`} /></Field>
          <ReaderStatus r={reader} onRetry={() => read()} onRules={() => read(true)} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={() => read()} disabled={locked || !c.transcript.trim()}>Find the actions</Button>
            <Button variant="marker" disabled={locked} onClick={() => replace(SAMPLE, "Use the sample")}><IconPlay />Fill in the sample</Button>
            <Button variant="outline" disabled={locked} onClick={() => file.current?.click()}><IconUpload />Upload .txt</Button>
            <input ref={file} type="file" accept=".txt,.md,text/plain" className="sr-only" tabIndex={-1} aria-label="Upload a transcript text file"
              onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = "";
                if (!f) return;
                if (f.size > 500_000) return toast("That file is too large. Use a text transcript under 500 KB.", { bad: true });
                const text = await f.text();
                if (text.length > MAX_CHARS) return toast(`That file has ${text.length.toLocaleString("en-GB")} characters and the limit is ${MAX_CHARS.toLocaleString("en-GB")}. Nothing was loaded.`, { bad: true });
                const now = latest().compose;
                replace({ ...now, title: now.title || f.name.replace(/\.\w+$/, ""), transcript: text }, "Use the file");
              }} />
            <Button variant="ghost" disabled={locked || !c.transcript} onClick={() => setPending({ next: { title: "", series: "", date: "", transcript: "" }, word: "Clear it" })}>Clear</Button>
          </div>
        </Card>
        <div><AIModePanel /></div>
      </div>
      <Confirm open={!!pending} onClose={() => setPending(null)} title="Replace your transcript?" yes={pending?.word ?? "Replace"} onYes={() => act((x) => saveCompose(x, pending!.next), "Replaced", true)}>
        <p>The text now in the box is replaced. You can undo straight afterwards.</p>
      </Confirm>
    </>
  );
}
