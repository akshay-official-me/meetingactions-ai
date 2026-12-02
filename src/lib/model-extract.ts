import { resolveDue } from "./dates";
import { verifyItems } from "./extract";
import { extractJSON, streamText, type LLMConfig, type Msg } from "./llm";
import { aliasMap, normalise, type Parsed } from "./transcript";
import type { Amb, Item } from "./types";

type Raw = { items?: unknown };
type RawItem = { kind?: unknown; text?: unknown; owner?: unknown; due_phrase?: unknown; owner_unclear?: unknown; evidence?: unknown };

export function buildPrompt(parsed: Parsed, meetingIso: string): Msg[] {
  const transcript = parsed.lines.map((l) => `L${l.n} ${l.speaker ? `[${l.speaker}] ` : ""}${l.text}`).join("\n");
  return [
    {
      role: "system",
      content:
        "You extract decisions and action items from a meeting transcript. Reply with JSON only, no prose.\n" +
        'Schema: {"items":[{"kind":"action"|"decision","text":"short imperative for actions","owner":"exact participant name or null","owner_unclear":"reason string or null","due_phrase":"the exact words naming the date, or null","evidence":[{"line":<number>,"quote":"exact words copied from that line"}]}]}\n' +
        "Rules: never guess an owner or a date. If the transcript does not name who will do it, owner is null and owner_unclear says why. If no date words appear, due_phrase is null. " +
        "Every item needs at least one evidence entry whose quote is copied verbatim from the line. Ignore chit-chat. Participants: " + parsed.speakers.join(", ") + ". Meeting date: " + meetingIso + ".",
    },
    { role: "user", content: transcript },
  ];
}

/** Turns model JSON into items. Owners must be real participants, dates are read by our own date code, quotes must exist in the transcript. */
export function itemsFromModelJson(json: Raw, parsed: Parsed, meetingIso: string): { items: Item[]; dropped: number } {
  const alias = aliasMap(parsed.speakers);
  const list = Array.isArray(json.items) ? (json.items as RawItem[]).slice(0, 60) : [];
  const built: Item[] = [];
  for (const r of list) {
    if (!r || typeof r !== "object") continue;
    const kind = r.kind === "decision" ? "decision" : r.kind === "action" ? "action" : null;
    const text = typeof r.text === "string" ? r.text.trim().slice(0, 300) : "";
    if (!kind || !text) continue;
    const evidence = (Array.isArray(r.evidence) ? r.evidence : [])
      .map((e: { line?: unknown; quote?: unknown }) => ({ line: Number(e?.line), quote: typeof e?.quote === "string" ? e.quote.trim() : "" }))
      .filter((e) => Number.isInteger(e.line) && e.line >= 1 && e.line <= parsed.lines.length && e.quote)
      .slice(0, 4);
    const ambiguities: Amb[] = [];
    let owner: string | null = null, due: string | null = null, dueText: string | undefined, dueNote: string | undefined;
    if (kind === "action") {
      const claimed = typeof r.owner === "string" ? alias.get(r.owner.trim().toLowerCase()) ?? null : null;
      const unclear = typeof r.owner_unclear === "string" && r.owner_unclear.trim() ? r.owner_unclear.trim().slice(0, 200) : null;
      if (claimed && !unclear) owner = claimed;
      else ambiguities.push({ field: "owner", code: "owner-unnamed", reason: unclear ?? (typeof r.owner === "string" && r.owner ? `"${r.owner.slice(0, 40)}" is not a participant in this transcript.` : "The transcript does not name an owner.") });
      const phrase = typeof r.due_phrase === "string" ? r.due_phrase.trim() : "";
      const evidenceText = normalise(evidence.map((e) => parsed.lines[e.line - 1]?.text ?? "").join(" "));
      const d = phrase && evidenceText.includes(normalise(phrase)) ? resolveDue(phrase, meetingIso) : ({ kind: "none" } as const);
      if (d.kind === "date") { due = d.iso; dueText = d.phrase; dueNote = d.note; }
      else if (d.kind === "vague") { dueText = d.phrase; ambiguities.push({ field: "due", code: "due-vague", reason: `"${d.phrase}" is not a date. Pick one.` }); }
      else ambiguities.push({ field: "due", code: "due-missing", reason: "No due date was mentioned." });
    }
    built.push({ id: "", kind, text, owner, due, dueText, dueNote, ambiguities, evidence, rule: "model suggestion, checked against the transcript" });
  }
  const { kept, dropped } = verifyItems(built, parsed.lines);
  return { items: kept.map((it, i) => ({ ...it, id: `i${i + 1}` })), dropped: dropped + (list.length - built.length) };
}

export async function extractWithModel(cfg: LLMConfig, parsed: Parsed, meetingIso: string, signal?: AbortSignal, onText?: (soFar: string) => void) {
  const reply = await streamText(cfg, buildPrompt(parsed, meetingIso), signal, onText);
  return itemsFromModelJson(extractJSON<Raw>(reply), parsed, meetingIso);
}
