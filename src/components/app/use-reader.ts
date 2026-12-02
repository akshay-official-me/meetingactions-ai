"use client";
import { useEffect, useRef, useState } from "react";
import { useAISettings } from "@/lib/ai-settings";
import { checkInput, readWithModel, readWithRules } from "@/lib/read";
import type { EngineInfo, Item } from "@/lib/types";

export type ReadResult = { items: Item[]; engine: EngineInfo };
/** Runs a reading with progress, cancel and retry. A result that arrives after cancel or leaving the page is dropped. */
export function useReader() {
  const ai = useAISettings();
  const [busy, setBusy] = useState(false);
  const [chars, setChars] = useState(0);
  const [error, setError] = useState("");
  const [failedAi, setFailedAi] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const cancel = () => { ctl.current?.abort(); ctl.current = null; setBusy(false); };
  const run = async (transcript: string, date: string, done: (r: ReadResult) => void, useRules = false) => {
    if (ctl.current) return;
    setError(""); setFailedAi(false);
    const bad = checkInput(transcript, date);
    if (bad) { setError(bad); return; }
    if (!useRules && ai.mode === "byok" && !ai.config) { setError("Paste your API key, or switch the reader to the rule-based demo."); return; }
    const c = (ctl.current = new AbortController());
    setBusy(true); setChars(0);
    try {
      let r: ReadResult;
      if (!useRules && ai.config) r = await readWithModel(ai.config, transcript, date, c.signal, (t) => setChars(t.length));
      else { await new Promise((ok) => setTimeout(ok, 350)); r = readWithRules(transcript, date); }
      if (!c.signal.aborted) done(r);
    } catch (e) {
      if (!c.signal.aborted) { setFailedAi(true); setError(`The AI request failed (${e instanceof Error ? e.message.slice(0, 160) : "unknown error"}). Nothing was changed.`); }
    } finally {
      if (ctl.current === c) { ctl.current = null; setBusy(false); }
    }
  };
  return { run, cancel, busy, chars, error, failedAi, usingAi: !!ai.config };
}
