// The sample workspace. Calder & Finch Logistics is fictional: every person, company, number and quote here is invented.
import { emptyState, isObj, MAX_TEXT, parseState, type AuditEntry, type Member, type State } from "./db";
import { buildDraft } from "./email";
import { extractRules } from "./extract";
import { RULES_ENGINE } from "./read";
import { SAMPLE_ATTENDEES, SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from "./sample";
import { MAX_CHARS, parseTranscript } from "./transcript";
import type { Item, Meeting } from "./types";

export const SERIES_OPS = "Weekly ops sync";
const member = (id: string, name: string, role: Member["role"]): Member => ({ id, name, email: SAMPLE_ATTENDEES[name] ?? `${name.toLowerCase().replace(/ /g, ".")}@calderfinch.example`, role, status: "active" });
export const SAMPLE_MEMBERS: Member[] = [
  member("u-priya", "Priya Nair", "admin"),
  member("u-marcus", "Marcus Webb", "manager"),
  member("u-ines", "Ines Duarte", "member"),
  member("u-tom", "Tom Okafor", "viewer"),
];
export const DEMO_USER = "u-priya";

type Past = { id: string; title: string; series: string; date: string; text: string; done: number[]; archived?: boolean; starred?: boolean; owners?: [number, string][]; dues?: [number, string | null][]; approve?: string[] };
const PAST: Past[] = [
  { id: "m-wk47", title: "Weekly ops sync, 24 November", series: SERIES_OPS, date: "2026-11-24", done: [0, 2], approve: ["Ines Duarte"], text: `Priya Nair: Morning all. Leeds first.
Marcus Webb: The second shift is hired. I'll publish the second shift plan by Wednesday.
Ines Duarte: Northline sent their rate sheet. I'll compare it against last year by Friday.
Hannah Lindqvist: The scanner vendor has gone quiet. I'll chase the vendor for a patch date by Thursday.
Priya Nair: We've decided the dock cameras wait until January.
Tom Okafor: I'll confirm the agency budget ceiling by 30 November.` },
  { id: "m-wk46", title: "Weekly ops sync, 17 November", series: SERIES_OPS, date: "2026-11-17", done: [0, 1, 2], text: `Priya Nair: Backlog is the headline again.
Marcus Webb: I'll draft the second shift job post by Thursday.
Ines Duarte: I'll book the Northline review call by Friday.
Priya Nair: We've agreed overtime stays capped at six hours a week.
Priya Nair: Dev, can you pull the missed-delivery numbers by Monday?
Dev Raman: Yes, will do.
Hannah Lindqvist: Someone needs to label the spare scanners before the peak.` },
  { id: "m-wk45", title: "Weekly ops sync, 10 November", series: SERIES_OPS, date: "2026-11-10", done: [0, 1], text: `Priya Nair: Short one today.
Marcus Webb: I'll count the Leeds backlog by Wednesday.
Tom Okafor: I'll send the peak budget summary to Priya by Friday.
Priya Nair: The plan is to hire a second shift rather than extend the first.
Hannah Lindqvist: I'll write up the scanner fault log soon.` },
  { id: "m-peak", title: "Peak season planning", series: "Peak planning", date: "2026-11-26", done: [1], starred: true, text: `Priya Nair: Peak planning. We have five weeks.
Marcus Webb: I'll map the overflow bay layout by 1 December.
Dev Raman: I'll prepare the holiday contact script by 4 December.
Ines Duarte: I can ask Northline about Saturday collections by Friday.
Priya Nair: We've decided there is no annual leave in the warehouse from 14 to 20 December.
Priya Nair: Hannah, please check the label printer spares by 3 December.
Hannah Lindqvist: Will do.
Tom Okafor: We should agree a returns cut-off date at some point.` },
  { id: "m-carrier", title: "Northline carrier review", series: "Carrier reviews", date: "2026-11-19", done: [0], approve: ["Tom Okafor"], text: `Ines Duarte: Northline hit ninety two percent on-time last quarter.
Tom Okafor: I'll request the penalty clause history from finance by Friday.
Ines Duarte: I'll send Northline the missed collection list by Monday.
Priya Nair: We're going to stay with Northline for the north region.
Ines Duarte: Tom, can you model a three percent rise by 27 November?
Tom Okafor: Sure.` },
  { id: "m-support", title: "Customer support retro", series: "Support retro", date: "2026-11-12", done: [0, 1, 2], text: `Dev Raman: Two themes: late parcels and unclear emails.
Dev Raman: I'll rewrite the delay email by Friday.
Hannah Lindqvist: I'll add a delay reason field to the ticket form by 20 November.
Priya Nair: We've agreed every delay gets a proactive email.
Priya Nair: Dev, can you share the top ten complaints by Monday?
Dev Raman: Yes.` },
  { id: "m-safety", title: "Warehouse safety committee", series: "Safety committee", date: "2026-11-05", done: [0, 1], archived: true, text: `Marcus Webb: One near miss at bay four this month.
Marcus Webb: I'll repaint the bay four walkway by 13 November.
Hannah Lindqvist: I'll fix the bay four mirror by Friday.
Priya Nair: We've decided pedestrians use the north door only.` },
];

const engine = RULES_ENGINE;
function build(p: Past, next: () => string): Meeting {
  const items: Item[] = extractRules(parseTranscript(p.text), p.date).map((it) => ({ ...it, id: next() }));
  items.filter((i) => i.kind === "action").forEach((it, k) => {
    if (p.done.includes(k)) { it.done = true; it.doneAt = `${p.date}T16:00:00.000Z`; }
  });
  return { id: p.id, title: p.title, series: p.series, date: p.date, transcript: p.text, isSample: true, items, engine, drafts: {}, archived: !!p.archived, starred: !!p.starred, createdAt: `${p.date}T11:00:00.000Z` };
}

export function seedState(origin = Date.now()): State {
  const s = emptyState();
  let n = 100;
  const next = () => `i-${n++}`;
  const current: Meeting = {
    id: "m-ops", title: SAMPLE_TITLE, series: SERIES_OPS, date: SAMPLE_DATE, transcript: SAMPLE_TRANSCRIPT, isSample: true,
    items: extractRules(parseTranscript(SAMPLE_TRANSCRIPT), SAMPLE_DATE).map((it) => ({ ...it, id: next() })),
    engine, drafts: {}, archived: false, starred: false, createdAt: "2026-12-01T11:00:00.000Z",
  };
  const all = [current, ...PAST.map((p) => build(p, next))].sort((a, b) => b.date.localeCompare(a.date));
  const settings = { ...s.settings };
  const audit: AuditEntry[] = [];
  let log = 1;
  const note = (m: Meeting, at: string, type: string, detail: string, actor = "Priya Nair") => audit.push({ id: log++, at, meeting: m.id, type, detail, actor });
  for (const m of [...all].reverse()) {
    note(m, m.createdAt, "meeting read", `${engine.label}: ${m.items.filter((i) => i.kind === "action").length} actions, ${m.items.filter((i) => i.kind === "decision").length} decisions`);
    for (const i of m.items.filter((x) => x.done)) note(m, i.doneAt!, "done", `${i.text}: marked done`, i.owner ?? "Priya Nair");
    for (const owner of PAST.find((p) => p.id === m.id)?.approve ?? []) {
      if (!m.items.some((i) => i.owner === owner)) continue;
      const d = buildDraft(m, owner, settings);
      if (d.blockers.length) continue;
      m.drafts[owner] = { status: "approved", approvedPrint: d.print, approvedBy: "Priya Nair", approvedAt: `${m.date}T17:00:00.000Z` };
      note(m, `${m.date}T17:00:00.000Z`, "draft approved", `Follow-up for ${owner} approved`);
    }
  }
  return {
    ...s, seeded: true, clockOrigin: origin, members: SAMPLE_MEMBERS.map((m) => ({ ...m })),
    meetings: Object.fromEntries(all.map((m) => [m.id, m])), order: all.map((m) => m.id),
    audit: audit.sort((a, b) => a.at.localeCompare(b.at)).map((a, i) => ({ ...a, id: i + 1 })), nextId: 1000,
  };
}

/** Carries the single meeting saved by the first version of this demo into the library. Approvals are not carried over. */
export function migrate(s: State, oldRaw: string | null): State {
  if (!oldRaw) return s;
  try {
    const o: unknown = JSON.parse(oldRaw);
    if (!isObj(o) || typeof o.transcript !== "string" || !o.transcript.trim()) return s;
    const title = typeof o.title === "string" ? o.title.slice(0, 120) : "";
    const date = typeof o.meetingDate === "string" ? o.meetingDate : "";
    const transcript = o.transcript.slice(0, MAX_CHARS);
    if (!Array.isArray(o.items)) return { ...s, compose: { title, series: "", date, transcript } };
    const drafts = Object.fromEntries(Object.entries(isObj(o.drafts) ? o.drafts : {}).flatMap(([k, d]) => (isObj(d) && (typeof d.body === "string" || typeof d.subject === "string")
      ? [[k, { status: "pending", subject: typeof d.subject === "string" ? d.subject.slice(0, MAX_TEXT) : undefined, body: typeof d.body === "string" ? d.body : undefined, basis: "carried-over" }]] : [])));
    let n = s.nextId;
    const items = o.items.filter(isObj).map((i) => ({ ...i, id: `i-${n++}` }));
    const raw = { id: "m-carried", title: title || "Your earlier meeting", series: "", date, transcript, isSample: o.isSample === true, items, engine: o.engine, drafts, createdAt: new Date().toISOString() };
    // Parsed through the same defensive reader as any saved data.
    const read = parseState(JSON.stringify({ ...s, meetings: { "m-carried": raw }, order: ["m-carried"] }));
    const m = read.meetings["m-carried"];
    if (!m) return { ...s, compose: { title, series: "", date, transcript } };
    return { ...s, nextId: n, meetings: { ...s.meetings, [m.id]: m }, order: [m.id, ...s.order] };
  } catch { return s; }
}

/** A state with no usable saved workspace gets the sample one (plus anything saved by the first version). */
export function ensureWorkspace(s: State, oldRaw: string | null, origin = Date.now()): State {
  return s.seeded ? s : migrate(seedState(origin), oldRaw);
}
