import { todayFor, type State } from "./db";
import { buildDrafts, type Draft } from "./email";
import { openAmbiguities, type Item, type Meeting } from "./types";

export type ItemStatus = "needs a call" | "overdue" | "due soon" | "open" | "done";
export type Row = { key: string; m: Meeting; it: Item; today: string; status: ItemStatus };
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function statusOf(it: Item, today: string): ItemStatus {
  if (it.done) return "done";
  if (it.due && it.due < today) return "overdue";
  if (openAmbiguities(it).length) return "needs a call";
  return it.due && it.due <= addDays(today, 3) ? "due soon" : "open";
}
export const meetingsOf = (s: State, archived = false) => s.order.map((i) => s.meetings[i]).filter((m) => m.archived === archived);
export function actionRows(s: State): Row[] {
  return meetingsOf(s).flatMap((m) => { const today = todayFor(s, m); return m.items.filter((i) => i.kind === "action").map((it) => ({ key: `${m.id}:${it.id}`, m, it, today, status: statusOf(it, today) })); });
}
export const needsCallRows = (s: State) => actionRows(s).filter((r) => !r.it.done && openAmbiguities(r.it).length);

/** Unfinished actions from earlier meetings in the same series. */
export function carriedOver(s: State, m: Meeting): Row[] {
  if (!m.series) return [];
  return actionRows(s).filter((r) => r.m.id !== m.id && r.m.series === m.series && r.m.date < m.date && !r.it.done);
}

export type QueuedDraft = { m: Meeting; d: Draft };
export const draftQueue = (s: State): QueuedDraft[] => meetingsOf(s).flatMap((m) => buildDrafts(m, s.settings).map((d) => ({ m, d })));

export type ActionFilter = { q: string; owner: string; status: "" | "unfinished" | ItemStatus; series: string; sort: "due" | "owner" | "meeting" | "task" };
export const NOBODY = "(no owner)";
export function filterRows(rows: Row[], f: ActionFilter): Row[] {
  const q = f.q.trim().toLowerCase();
  const out = rows.filter((r) => (!q || `${r.it.text} ${r.it.owner ?? ""} ${r.m.title} ${r.it.evidence.map((e) => e.quote).join(" ")}`.toLowerCase().includes(q)) &&
    (!f.owner || (r.it.owner ?? NOBODY) === f.owner) && (!f.series || r.m.series === f.series) &&
    (!f.status || (f.status === "unfinished" ? !r.it.done : f.status === "needs a call" ? !r.it.done && openAmbiguities(r.it).length > 0 : r.status === f.status)));
  const last = "￿";
  const key: Record<ActionFilter["sort"], (r: Row) => string> = { due: (r) => r.it.due ?? last, owner: (r) => r.it.owner ?? last, meeting: (r) => r.m.date, task: (r) => r.it.text.toLowerCase() };
  return out.sort((a, b) => (f.sort === "meeting" ? -1 : 1) * key[f.sort](a).localeCompare(key[f.sort](b)));
}

export type MeetingFilter = { q: string; series: string; show: "active" | "archived" | "starred"; sort: "newest" | "oldest" | "title" | "calls" };
export const openCalls = (m: Meeting) => m.items.filter((i) => i.kind === "action" && !i.done && openAmbiguities(i).length).length;
export function filterMeetings(s: State, f: MeetingFilter): Meeting[] {
  const q = f.q.trim().toLowerCase();
  const out = meetingsOf(s, f.show === "archived").filter((m) => (f.show !== "starred" || m.starred) && (!f.series || m.series === f.series) &&
    (!q || `${m.title} ${m.series} ${m.transcript} ${m.items.map((i) => `${i.text} ${i.owner ?? ""}`).join(" ")}`.toLowerCase().includes(q)));
  return out.sort((a, b) => f.sort === "title" ? a.title.localeCompare(b.title) : f.sort === "calls" ? openCalls(b) - openCalls(a) : (f.sort === "oldest" ? 1 : -1) * a.date.localeCompare(b.date));
}
export const seriesList = (s: State) => [...new Set(Object.values(s.meetings).map((m) => m.series).filter(Boolean))].sort();
/** Names that can own an action: people in the meeting, the team, and anyone already used. */
export function peopleFor(s: State, speakers: string[] = []): string[] {
  return [...new Set([...speakers, ...s.members.map((m) => m.name), ...Object.values(s.meetings).flatMap((m) => m.items.map((i) => i.owner ?? ""))].filter(Boolean))];
}

export function analytics(s: State) {
  const rows = actionRows(s);
  const open = rows.filter((r) => !r.it.done);
  const owners = [...new Set(rows.map((r) => r.it.owner ?? NOBODY))].map((owner) => {
    const mine = rows.filter((r) => (r.it.owner ?? NOBODY) === owner);
    return { owner, done: mine.filter((r) => r.it.done).length, open: mine.filter((r) => !r.it.done && r.status !== "overdue").length, overdue: mine.filter((r) => r.status === "overdue").length };
  }).sort((a, b) => b.open + b.overdue - (a.open + a.overdue) || a.owner.localeCompare(b.owner));
  const meetings = meetingsOf(s).slice().sort((a, b) => a.date.localeCompare(b.date)).map((m) => {
    const a = m.items.filter((i) => i.kind === "action");
    return { id: m.id, title: m.title, date: m.date, done: a.filter((i) => i.done).length, open: a.filter((i) => !i.done).length };
  });
  const flag = (re: RegExp) => open.filter((r) => openAmbiguities(r.it).some((a) => re.test(a.code))).length;
  const drafts = draftQueue(s);
  return {
    total: rows.length, done: rows.length - open.length, open: open.length, overdue: rows.filter((r) => r.status === "overdue").length,
    needsCall: open.filter((r) => openAmbiguities(r.it).length).length,
    clearAtFirstRead: rows.length ? Math.round((100 * rows.filter((r) => r.it.ambiguities.length === 0).length) / rows.length) : 0,
    completion: rows.length ? Math.round((100 * (rows.length - open.length)) / rows.length) : 0,
    owners, meetings,
    flags: [{ label: "Owner unclear", n: flag(/^owner/) }, { label: "Date vague", n: flag(/due-vague/) }, { label: "No date said", n: flag(/due-missing/) }],
    drafts: { approved: drafts.filter((x) => x.d.status === "approved").length, waiting: drafts.filter((x) => x.d.status === "pending").length, rejected: drafts.filter((x) => x.d.status === "rejected").length },
  };
}
