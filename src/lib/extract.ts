import { resolveDue, type DueResult } from "./dates";
import { aliasMap, parseTranscript, quoteInLine, type Line, type Parsed } from "./transcript";
import type { Amb, Item } from "./types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const splitSentences = (t: string) => t.split(/(?<=[.!?])\s+(?=["'(]?[\p{Lu}\d])/u).map((s) => s.trim()).filter(Boolean);
const wc = (s: string) => s.split(/\s+/).filter(Boolean).length;

const DECISION = new RegExp(
  [
    String.raw`\bwe(?:'ve| have)?\s+(?:decided|agreed|settled)\b`,
    String.raw`\bwe(?:'ll| will|'re| are)\s+(?:go(?:ing)?|stick(?:ing)?|stay(?:ing)?)\s+(?:with|to)\b`,
    String.raw`\blet'?s\s+(?:go|stick|stay)\s+(?:with|to)\b`,
    String.raw`\bdecision(?:\s+is)?\s*[:\-]`,
    String.raw`\b(?:it'?s|that'?s|this is)\s+(?:decided|agreed|approved|settled)\b`,
    String.raw`\b(?:approved|signed off)\b`,
    String.raw`\bfinal call\b`,
    String.raw`\bthe plan is\b`,
    String.raw`\bwe(?:'re| are)\s+(?:not going to|dropping|stopping|switching|moving)\b`,
    String.raw`\bwe (?:won't|will not|are not|aren't)\b`,
  ].join("|"),
  "i",
);
const FIRST_PERSON = /\b(?:I'll|I will|I can (?:take|own|handle|do|send|draft|check|follow|get|set)|I'm going to|I am going to|let me)\s+(.+)/i;
const FIRST_SKIP = /^(?:be|see|say|have to go|miss|just say|think|try and see)\b/i;
const MARKED = /^(?:action(?:\s+item)?|todo|to-do|AI)\s*[:\-–]\s*(.+)/i;
const REQUEST = /^(?:(?:so|and|ok|okay|right)[,\s]+)?(?:can|could|would) you\s+(.+?)\?$/i;
const COLLECTIVE = /\b(?:someone|somebody|anyone|anybody|we|the team|everyone|ops)\s+(?:really\s+)?(?:need to|needs to|should|must|have to|has to|ought to)\s+(.+)/i;
const REPLY = /^(?:sure|yes|yep|yeah|absolutely|of course|no problem|will do|on it|got it|happy to|I can|I'll|I will)\b/i;

function clean(task: string, phrase?: string): string {
  let t = task.trim();
  if (phrase) {
    const i = t.toLowerCase().indexOf(phrase.toLowerCase());
    if (i >= 0) t = (t.slice(0, i) + " " + t.slice(i + phrase.length)).trim();
  }
  t = t
    .replace(/^to\s+/i, "")
    .replace(/\s+(?:by|before|on|until|for|due)\s*(?=[,.;:!?]|$)/i, "")
    .replace(/\s+(?:by|before|on|until)$/i, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;:.!?]+$/, "")
    .replace(/^[\s,;:-]+/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function dueAmbiguity(d: DueResult): { due: string | null; dueText?: string; dueNote?: string; amb?: Amb } {
  if (d.kind === "date") return { due: d.iso, dueText: d.phrase, dueNote: d.note };
  if (d.kind === "vague") return { due: null, dueText: d.phrase, amb: { field: "due", code: "due-vague", reason: `"${d.phrase}" is not a date. Pick one.` } };
  return { due: null, amb: { field: "due", code: "due-missing", reason: "No due date was mentioned." } };
}

/** Rule-based extraction. No model involved: every item comes from a visible wording pattern in one transcript line. */
export function extractRules(parsed: Parsed, meetingIso: string): Item[] {
  const { lines, speakers } = parsed;
  const alias = aliasMap(speakers);
  const names = [...alias.keys()].sort((a, b) => b.length - a.length).map(esc);
  const NAMED = names.length
    ? new RegExp(String.raw`\b(${names.join("|")})\b\s*,?\s*(?:will|'ll|is going to|to|should|needs to|need to|has to|can you|could you|can|please)\s+(.+)`, "i")
    : null;
  const NAMED_TAIL = names.length ? new RegExp(String.raw`^(?:can|could|would) you\s+(.+?),?\s*\b(${names.join("|")})\b\s*\?$`, "i") : null;
  const NAME_START = names.length ? new RegExp(String.raw`^(${names.join("|")})\b\s*(?:to|will|'ll|:|-|–)\s*(.+)`, "i") : null;

  const items: Item[] = [];
  const consumed = new Set<number>();
  const push = (it: Omit<Item, "id" | "ambiguities"> & { ambiguities?: Amb[] }) => items.push({ ...it, id: `i${items.length + 1}`, ambiguities: it.ambiguities || [] });

  const finish = (kind: "action", line: Line, sentence: string, si: number, sentences: string[], task: string, owner: string | null, rule: string, ownerAmb?: Amb, extraLines: Line[] = []) => {
    // Due: this sentence, then the next sentence if it is only a date remark, then the replier's line.
    let d = resolveDue(sentence, meetingIso);
    const evidence = [{ line: line.n, quote: sentence }];
    if (d.kind === "none") {
      const nxt = sentences[si + 1];
      if (nxt && wc(nxt) <= 8) { const dn = resolveDue(nxt, meetingIso); if (dn.kind !== "none") { d = dn; evidence[0] = { line: line.n, quote: sentence + " " + nxt }; } }
    }
    for (const rl of extraLines) {
      const first = splitSentences(rl.text)[0] || rl.text;
      const dr = resolveDue(rl.text, meetingIso);
      if (d.kind === "none" && dr.kind !== "none") d = dr;
      evidence.push({ line: rl.n, quote: first });
    }
    const du = dueAmbiguity(d);
    const text = clean(task, d.kind !== "none" ? d.phrase : undefined);
    const ambiguities: Amb[] = [];
    if (ownerAmb) ambiguities.push(ownerAmb);
    if (du.amb) ambiguities.push(du.amb);
    push({ kind, text, owner, due: du.due, dueText: du.dueText, dueNote: du.dueNote, ambiguities, evidence, rule });
  };

  for (const line of lines) {
    if (consumed.has(line.n)) continue;
    const sentences = splitSentences(line.text);
    sentences.forEach((s, si) => {
      if (wc(s) < 3) return;
      const isQ = s.trim().endsWith("?");

      if (!isQ && DECISION.test(s)) {
        push({ kind: "decision", text: clean(s.replace(/^(?:so|ok|okay|right|alright|good)[,.]?\s+/i, "")), owner: null, due: null, ambiguities: [], evidence: [{ line: line.n, quote: s }], rule: "decision wording" });
        return;
      }

      let m: RegExpMatchArray | null;
      if ((m = s.match(MARKED))) {
        const rest = m[1];
        const nm = NAME_START && rest.match(NAME_START);
        if (nm) return finish("action", line, s, si, sentences, nm[2], alias.get(nm[1].toLowerCase()) || null, "marked action item, named owner");
        return finish("action", line, s, si, sentences, rest, null, "marked action item, no owner", { field: "owner", code: "owner-unnamed", reason: "The action is marked but no owner is named." });
      }
      if (NAMED_TAIL && (m = s.match(NAMED_TAIL))) {
        { const owner = alias.get(m[2].toLowerCase()) || null; const next = lines[line.n]; const accepted = !!(owner && next && next.speaker === owner && REPLY.test(next.text)); if (accepted) consumed.add(next.n); return finish("action", line, s, si, sentences, m[1], owner, accepted ? "request to a named person, accepted" : "request to a named person", undefined, accepted ? [next] : []); }
      }
      if (NAMED && (m = s.match(NAMED)) && !(isQ && !/can you|could you/i.test(s))) {
        const owner = alias.get(m[1].toLowerCase()) || null;
        if (owner && owner === line.speaker && /^(?:can you|could you)/i.test(s.slice(m.index! + m[1].length).trim())) { /* speaker asking themselves: not an assignment */ }
        else {
          const next = lines[line.n];
          const asked = /\b(?:can you|could you|please)\b/i.test(s);
          const accepted = !!(asked && owner && next && next.speaker === owner && REPLY.test(next.text));
          if (accepted) consumed.add(next.n);
          return finish("action", line, s, si, sentences, m[2], owner, accepted ? "request to a named person, accepted" : "named owner", undefined, accepted ? [next] : []);
        }
      }
      if (!isQ && (m = s.match(FIRST_PERSON)) && !FIRST_SKIP.test(m[1]) && line.speaker) {
        return finish("action", line, s, si, sentences, m[1], line.speaker, "first-person commitment");
      }
      if ((m = s.match(REQUEST)) && line.speaker) {
        const next = lines[line.n]; // line.n is 1-based, so this is the following line
        if (next && next.speaker && next.speaker !== line.speaker && REPLY.test(next.text)) {
          consumed.add(next.n);
          return finish("action", line, s, si, sentences, m[1], next.speaker, "request, accepted by the next speaker", undefined, [next]);
        }
        return finish("action", line, s, si, sentences, m[1], null, "request with no named or answering person", { field: "owner", code: "owner-unconfirmed", reason: 'The request says "you" and nobody accepted it on the next line.' });
      }
      if (!isQ && (m = s.match(COLLECTIVE)) && wc(m[1]) >= 3) {
        return finish("action", line, s, si, sentences, m[1], null, "group or unnamed duty", { field: "owner", code: "owner-unnamed", reason: 'Wording like "someone" or "we" names nobody.' });
      }
    });
  }
  return items;
}

export function extractFromText(raw: string, meetingIso: string): { parsed: Parsed; items: Item[] } {
  const parsed = parseTranscript(raw);
  return { parsed, items: extractRules(parsed, meetingIso) };
}

/** Evidence gate: an item stays only if every quoted line exists and contains its quote. Used for model output. */
export function verifyItems(items: Item[], lines: Line[]): { kept: Item[]; dropped: number } {
  const kept = items.filter((it) => it.evidence.length > 0 && it.evidence.every((e) => quoteInLine(lines[e.line - 1], e.quote)));
  return { kept, dropped: items.length - kept.length };
}
