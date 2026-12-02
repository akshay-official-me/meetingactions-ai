import { formatDate } from "./dates";
import { openAmbiguities, type Item } from "./types";

/** CSV cell safe for spreadsheets: a cell that starts like a formula is forced to plain text with a leading apostrophe. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  s = s.replace(/\u0000/g, "");
  if (/^[\s\u00a0]*[=+\-@\t\r\uff1d\uff0b\uff0d\uff20|%]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function status(it: Item): string {
  const open = openAmbiguities(it);
  if (it.kind === "decision") return "decision";
  return open.length ? `needs a call: ${open.map((a) => a.field).join(" and ")}` : "ready";
}

export function toCsv(items: Item[], title: string, meetingDate: string): string {
  const head = ["id", "type", "task", "owner", "due", "status", "evidence_lines", "evidence_quote", "meeting", "meeting_date"];
  const rows = items.map((it) => [
    it.id, it.kind, it.text, it.owner ?? "", it.due ?? "", status(it),
    it.evidence.map((e) => e.line).join(" "), it.evidence.map((e) => e.quote).join(" / "), title, meetingDate,
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Escapes text so it renders as plain text in any Markdown viewer: no links, HTML, headings, tables or emphasis. */
export function mdEscape(v: unknown): string {
  return String(v ?? "")
    .replace(/[\r\n\t\u2028\u2029]+/g, " ")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\\`*_{}[\]()#+!|~$]/g, "\\$&")
    .replace(/^(\s*)([-=:.])/, "$1\\$2")
    .replace(/\b(https?|ftp|javascript|data|vbscript|file|mailto)(:)/gi, "$1\\$2")
    .replace(/\bwww\./gi, "www\\.")
    .replace(/@/g, "&#64;")
    .trim();
}

export function toMarkdown(items: Item[], title: string, meetingDate: string): string {
  const actions = items.filter((i) => i.kind === "action");
  const decisions = items.filter((i) => i.kind === "decision");
  const out: string[] = [`# ${mdEscape(title)}`, "", `Meeting date: ${mdEscape(formatDate(meetingDate))}`, "", "## Decisions", ""];
  if (!decisions.length) out.push("None found.");
  for (const d of decisions) out.push(`- ${mdEscape(d.text)} (line ${d.evidence.map((e) => e.line).join(", ")})`);
  out.push("", "## Actions", "");
  if (!actions.length) out.push("None found.");
  for (const a of actions) {
    const open = openAmbiguities(a);
    const owner = a.owner ? mdEscape(a.owner) : "owner not set";
    const due = a.due ? mdEscape(formatDate(a.due)) : "no due date";
    out.push(`- ${mdEscape(a.text)} (${owner}; ${due}; line ${a.evidence.map((e) => e.line).join(", ")})${open.length ? " **Needs a call:** " + mdEscape(open.map((x) => x.reason).join(" ")) : ""}`);
  }
  return out.join("\n") + "\n";
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r\n?|\n|\u2028|\u2029/g, "\\n").replace(/[;,]/g, "\\$&").replace(/[\u0000-\u001f\u007f]/g, " ");
/** Folds long calendar lines at 75 bytes without splitting a character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = "", len = 0;
  for (const ch of line) { const n = enc.encode(ch).length; if (len + n > 75) { out += "\r\n "; len = 1; } out += ch; len += n; }
  return out;
}
/** Calendar file with one all-day entry per open action that has a date. Importing it is the person's own step. */
export function toIcs(rows: { id: string; text: string; owner: string | null; due: string; meeting: string }[], stamp: string): string {
  const day = (iso: string, add = 0) => new Date(Date.parse(`${iso}T00:00:00Z`) + add * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MeetingActions demo//EN"];
  for (const r of rows) out.push("BEGIN:VEVENT", `UID:${r.id}@meetingactions.invalid`, `DTSTAMP:${stamp.replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${day(r.due)}`, `DTEND;VALUE=DATE:${day(r.due, 1)}`,
    `SUMMARY:${icsText(`${r.owner ?? "No owner"}: ${r.text}`)}`, `DESCRIPTION:${icsText(`From ${r.meeting}`)}`, "END:VEVENT");
  out.push("END:VCALENDAR");
  return out.map(fold).join("\r\n") + "\r\n";
}
