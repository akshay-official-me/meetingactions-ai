export type Line = { n: number; time?: string; speaker?: string; text: string };
export type Parsed = { lines: Line[]; speakers: string[] };

export const MAX_CHARS = 60_000;
const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?`;
const NAME = String.raw`\p{Lu}[\p{L}'.-]*(?:\s+\p{L}[\p{L}'.-]*){0,3}`;
const RE_BRACKET = new RegExp(String.raw`^\s*\[?(${TIME})\]?\s+(${NAME})\s*:\s*(.*)$`, "u");
const RE_PAREN = new RegExp(String.raw`^\s*(${NAME})\s*\((${TIME})\)\s*:\s*(.*)$`, "u");
const RE_PLAIN = new RegExp(String.raw`^\s*(${NAME})\s*:\s*(.*)$`, "u");

/** Parse "[00:12] Name: text", "Name (00:12): text" or "Name: text". Unlabelled lines continue the previous speaker. */
export function parseTranscript(raw: string): Parsed {
  const lines: Line[] = [];
  const speakers: string[] = [];
  const seen = new Set<string>();
  const add = (s: string) => { if (!seen.has(s)) { seen.add(s); speakers.push(s); } };
  const text = raw.replace(/\r\n?/g, "\n").slice(0, MAX_CHARS);
  for (const row of text.split("\n")) {
    if (!row.trim()) continue;
    let time: string | undefined, speaker: string | undefined, body = row.trim();
    let m = row.match(RE_BRACKET);
    if (m) { time = m[1]; speaker = m[2]; body = m[3]; }
    else if ((m = row.match(RE_PAREN))) { speaker = m[1]; time = m[2]; body = m[3]; }
    else if ((m = row.match(RE_PLAIN)) && m[1].length <= 40) { speaker = m[1]; body = m[2]; }
    if (speaker) {
      speaker = speaker.replace(/\s+/g, " ").trim();
      add(speaker);
    }
    lines.push({ n: lines.length + 1, time, speaker, text: body.trim() });
  }
  return { lines, speakers };
}

/** Name aliases that resolve to exactly one participant ("Priya" -> "Priya Nair"). */
export function aliasMap(speakers: string[]): Map<string, string> {
  const map = new Map<string, string>();
  const firstCount = new Map<string, number>();
  for (const s of speakers) { const f = s.split(" ")[0].toLowerCase(); firstCount.set(f, (firstCount.get(f) || 0) + 1); }
  for (const s of speakers) {
    map.set(s.toLowerCase(), s);
    const f = s.split(" ")[0].toLowerCase();
    if (firstCount.get(f) === 1) map.set(f, s);
  }
  return map;
}

export const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** A quote counts as evidence only if it appears in that line, ignoring case, punctuation and spacing. */
export function quoteInLine(line: Line | undefined, quote: string): boolean {
  if (!line || !quote.trim()) return false;
  return normalise(line.text).includes(normalise(quote));
}
