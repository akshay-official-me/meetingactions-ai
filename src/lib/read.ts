import { isIso } from "./dates";
import { extractRules } from "./extract";
import type { LLMConfig } from "./llm";
import { extractWithModel } from "./model-extract";
import { parseTranscript } from "./transcript";
import type { EngineInfo, Item } from "./types";

export const RULES_ENGINE: EngineInfo = { mode: "rules", label: "Rule-based reader, no AI model" };

export function checkInput(transcript: string, date: string): string | null {
  if (parseTranscript(transcript).lines.length < 2) return "Paste at least two lines of transcript first.";
  if (!isIso(date)) return "Pick the meeting date: due dates like “Friday” are read from it.";
  return null;
}
export function readWithRules(transcript: string, date: string): { items: Item[]; engine: EngineInfo } {
  return { items: extractRules(parseTranscript(transcript), date), engine: RULES_ENGINE };
}
export async function readWithModel(cfg: LLMConfig, transcript: string, date: string, signal: AbortSignal, onText: (soFar: string) => void): Promise<{ items: Item[]; engine: EngineInfo }> {
  const r = await extractWithModel(cfg, parseTranscript(transcript), date, signal, onText);
  signal.throwIfAborted();
  return { items: r.items, engine: { mode: "llm", label: `AI model (${cfg.model}), every quote verified`, dropped: r.dropped } };
}

/** How firm the evidence is, in words. This describes how the item was found; it is not a probability. */
export function strength(it: Item): { label: string; level: 3 | 2 | 1 } {
  if (it.manual) return { label: "Added by a person", level: 3 };
  if (it.kind === "action" && it.ambiguities.some((a) => !(a.field === "owner" ? it.humanOwner : it.humanDue))) return { label: "Needs your call", level: 1 };
  if (it.rule.startsWith("model")) return { label: "Model suggestion, quote verified", level: 2 };
  if (/marked action|first-person|accepted|decision wording/.test(it.rule)) return { label: "Said outright", level: 3 };
  return { label: "Read from wording", level: 2 };
}
