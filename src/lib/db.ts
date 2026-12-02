import { isIso } from "./dates";
import { MAX_CHARS } from "./transcript";
import type { Amb, DraftState, EngineInfo, Evidence, Item, Meeting } from "./types";

export type Role = "admin" | "manager" | "member" | "viewer";
export const ROLE_LABEL: Record<Role, string> = { admin: "Ops lead (admin)", manager: "Team manager", member: "Coordinator", viewer: "Viewer" };
export type Member = { id: string; name: string; email: string; role: Role; status: "active" | "invited" };
export type AuditEntry = { id: number; at: string; meeting: string; type: string; detail: string; actor: string };
export type Notice = { id: number; at: string; title: string; body: string; href?: string; read?: boolean };
export type ApiKey = { id: string; name: string; prefix: string; createdAt: string };
export type Settings = { desk: string; signoff: string; includeDecisions: boolean };
export type Onboarding = { dismissed: boolean; steps: Record<string, boolean> };
export type Compose = { title: string; series: string; date: string; transcript: string };
export type State = {
  v: 2; seeded: boolean; clockOrigin: number; me: string | null;
  meetings: Record<string, Meeting>; order: string[]; compose: Compose; audit: AuditEntry[]; notices: Notice[];
  members: Member[]; apiKeys: ApiKey[]; integrations: Record<string, boolean>;
  settings: Settings; onboarding: Onboarding; nextId: number;
};

export const KEY = "meetingactions:v2";
/** First version of this demo. Read once to carry the person's meeting over, then removed. */
export const OLD_KEY = "meetingactions.workspace.v1";
export const MAX_AUDIT = 600;
export const MAX_MEETINGS = 100;
export const MAX_ITEMS = 120;
export const MAX_TEXT = 300;
export const MAX_BODY = 12_000;
/** Larger than any generated message (every item at full length), so a saved one is never cut on reload. */
export const MAX_STORED_BODY = 60_000;
export const MAX_SUBJECT = 200;
/** The sample workspace clock starts here and then runs in real time, so "overdue" stays believable. */
export const SAMPLE_START = Date.parse("2026-12-02T09:00:00Z");

export const emptyCompose = (): Compose => ({ title: "", series: "", date: "", transcript: "" });
export const DEFAULT_SETTINGS: Settings = { desk: "Calder & Finch operations", signoff: "Thanks", includeDecisions: true };
export const emptyState = (): State => ({
  v: 2, seeded: false, clockOrigin: 0, me: null, meetings: {}, order: [], compose: emptyCompose(), audit: [], notices: [],
  members: [], apiKeys: [], integrations: {}, settings: { ...DEFAULT_SETTINGS }, onboarding: { dismissed: false, steps: {} }, nextId: 1,
});

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = "", max = MAX_TEXT) => (typeof v === "string" ? v.slice(0, max) : fallback);
const optStr = (v: unknown, max = MAX_TEXT) => (typeof v === "string" ? v.slice(0, max) : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Any readable timestamp in a sensible range, rewritten as full ISO so screens can slice and format it. */
const optTime = (v: unknown): string | undefined => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return t >= Date.UTC(2000, 0, 1) && t < Date.UTC(2100, 0, 1) ? new Date(t).toISOString() : undefined;
};
const time = (v: unknown) => optTime(v) ?? new Date(SAMPLE_START).toISOString();
/** Counter-sized whole numbers only, so adding one always gives a new value. */
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) < 1e12;
const origin = (v: unknown) => (typeof v === "number" && v >= Date.UTC(2020, 0, 1) && v <= Date.now() ? v : 0);
const optCount = (v: unknown) => (count(v) ? v : undefined);
const day = (v: unknown): v is string => typeof v === "string" && isIso(v);
/** Ids are object keys, so they are limited to a safe shape. */
export const safeId = (v: unknown): v is string => typeof v === "string" && /^[a-z]{1,3}-[a-z0-9-]{1,40}$/i.test(v);
export const safeName = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= 120 && !(v in Object.prototype) && v !== "__proto__";

const DAMAGED = "Saved data was damaged here. Check it and set it yourself.";
function ambiguities(raw: unknown, owner: string | null, due: string | null): Amb[] {
  const ok = Array.isArray(raw) && raw.every((a) => isObj(a) && (a.field === "owner" || a.field === "due") && typeof a.code === "string" && typeof a.reason === "string");
  if (ok) return (raw as Amb[]).slice(0, 6).map((a) => ({ field: a.field, code: str(a.code, "", 40), reason: str(a.reason) }));
  // A damaged list could hide an open question, so anything not clearly set is put back to the person.
  return [...(owner ? [] : [{ field: "owner" as const, code: "owner-damaged", reason: DAMAGED }]), { field: "due" as const, code: "due-vague", reason: due ? "Saved data was damaged here. Confirm the date." : DAMAGED }];
}
function item(raw: unknown): Item | null {
  if (!isObj(raw) || !safeId(raw.id) || (raw.kind !== "action" && raw.kind !== "decision") || typeof raw.text !== "string") return null;
  const evidence = arr(raw.evidence).filter((e): e is Evidence => isObj(e) && Number.isInteger(e.line) && (e.line as number) >= 1 && typeof e.quote === "string").slice(0, 6).map((e) => ({ line: e.line, quote: e.quote.slice(0, 600) }));
  if (!evidence.length) return null;
  const owner = safeName(raw.owner) ? raw.owner : null;
  const due = day(raw.due) ? raw.due : null;
  const intact = (raw.owner === null || owner !== null) && (raw.due === null || due !== null);
  const action = raw.kind === "action";
  return {
    id: raw.id, kind: raw.kind, text: raw.text.slice(0, MAX_TEXT), owner, due, evidence,
    ambiguities: action ? ambiguities(intact ? raw.ambiguities : null, owner, due) : [],
    rule: str(raw.rule, "saved item"), dueText: optStr(raw.dueText), dueNote: optStr(raw.dueNote),
    humanOwner: intact && raw.humanOwner === true, humanDue: intact && raw.humanDue === true,
    textRev: optCount(raw.textRev), ownerRev: optCount(raw.ownerRev), dueRev: optCount(raw.dueRev), doneRev: optCount(raw.doneRev),
    humanText: raw.humanText === true, manual: raw.manual === true, done: raw.done === true, doneAt: optTime(raw.doneAt),
  };
}
function draft(raw: unknown): DraftState | null {
  if (!isObj(raw)) return null;
  const status = raw.status === "approved" || raw.status === "rejected" ? raw.status : "pending";
  return {
    status, subject: optStr(raw.subject, MAX_SUBJECT), body: optStr(raw.body, MAX_STORED_BODY), basis: optStr(raw.basis, 80),
    approvedPrint: status === "approved" ? optStr(raw.approvedPrint, 80) : undefined, approvedBy: optStr(raw.approvedBy), approvedAt: optTime(raw.approvedAt),
  };
}
function engine(raw: unknown): EngineInfo {
  if (!isObj(raw)) return { mode: "rules", label: "Rule-based reader, no AI model" };
  return { mode: raw.mode === "llm" ? "llm" : "rules", label: str(raw.label, "Rule-based reader, no AI model"), note: optStr(raw.note), dropped: Number.isInteger(raw.dropped) ? (raw.dropped as number) : undefined };
}
const unique = <T extends { id: string | number }>(list: T[]) => [...new Map(list.map((x) => [x.id, x])).values()];
function meeting(raw: unknown): Meeting | null {
  if (!isObj(raw) || !safeId(raw.id) || typeof raw.transcript !== "string") return null;
  const items = unique(arr(raw.items).map(item).filter((x): x is Item => !!x)).slice(0, MAX_ITEMS);
  const drafts = Object.fromEntries(Object.entries(isObj(raw.drafts) ? raw.drafts : {}).flatMap(([k, v]) => { const d = draft(v); return safeName(k) && d ? [[k, d]] : []; }));
  return {
    id: raw.id, title: str(raw.title, "Untitled meeting", 120), series: str(raw.series, "", 80), date: day(raw.date) ? raw.date : "2026-12-01",
    transcript: raw.transcript.slice(0, MAX_CHARS), transcriptEdit: optStr(raw.transcriptEdit, MAX_CHARS), isSample: raw.isSample === true, items,
    engine: engine(raw.engine), drafts, archived: raw.archived === true, starred: raw.starred === true, createdAt: time(raw.createdAt),
  };
}

/** Reads saved state defensively: each damaged field is replaced and each unreadable row dropped, so no screen can crash on it. */
export function parseState(raw: string | null): State {
  const base = emptyState();
  if (!raw) return base;
  try {
    const j: unknown = JSON.parse(raw);
    if (!isObj(j) || j.v !== 2) return base;
    const members = unique(arr(j.members).flatMap((m): Member[] => (isObj(m) && safeId(m.id) && typeof m.name === "string" && m.name.trim() && typeof m.role === "string" && Object.hasOwn(ROLE_LABEL, m.role)
      ? [{ id: m.id, name: m.name.slice(0, 80), email: str(m.email, "", 120), role: m.role as Role, status: m.status === "invited" ? "invited" : "active" }] : [])));
    if (!members.some((m) => m.role === "admin")) return base;
    const meetings: Record<string, Meeting> = {};
    for (const [k, v] of Object.entries(isObj(j.meetings) ? j.meetings : {})) { const m = meeting(v); if (m && m.id === k) meetings[k] = m; }
    const listed = arr(j.order).filter((i): i is string => typeof i === "string" && Object.hasOwn(meetings, i));
    const c = isObj(j.compose) ? j.compose : {};
    const s = isObj(j.settings) ? j.settings : {};
    const o = isObj(j.onboarding) ? j.onboarding : {};
    const audit = unique(arr(j.audit).flatMap((a) => (isObj(a) && count(a.id) && typeof a.detail === "string"
      ? [{ id: a.id, at: time(a.at), meeting: str(a.meeting, "", 50), type: str(a.type, "note", 30), detail: a.detail.slice(0, 600), actor: str(a.actor, "Unknown", 80) }] : []))).slice(-MAX_AUDIT);
    const notices = unique(arr(j.notices).flatMap((n) => (isObj(n) && count(n.id) && typeof n.title === "string"
      ? [{ id: n.id, at: time(n.at), title: n.title.slice(0, 120), body: str(n.body), href: typeof n.href === "string" && n.href.startsWith("/app/") ? n.href.slice(0, MAX_TEXT) : undefined, read: n.read === true }] : []))).slice(0, 40);
    const apiKeys = unique(arr(j.apiKeys).flatMap((k) => (isObj(k) && safeId(k.id) && typeof k.name === "string" ? [{ id: k.id, name: k.name.slice(0, 60), prefix: str(k.prefix, "", 20), createdAt: time(k.createdAt) }] : [])));
    // The next id must be above every id already in use, whatever the saved counter says.
    const used = [...audit, ...notices].map((x) => x.id).concat([...Object.values(meetings).flatMap((m) => m.items), ...members, ...apiKeys].map((x) => Number(/^[a-z]-(\d{1,11})$/.exec(x.id)?.[1] ?? 0)));
    return {
      v: 2, seeded: true, clockOrigin: origin(j.clockOrigin),
      me: typeof j.me === "string" && members.some((m) => m.id === j.me) ? j.me : null,
      meetings, order: [...new Set([...listed, ...Object.keys(meetings)])],
      compose: { title: str(c.title, "", 120), series: str(c.series, "", 80), date: day(c.date) ? c.date : "", transcript: str(c.transcript, "", MAX_CHARS) },
      audit, notices, members, apiKeys,
      integrations: Object.fromEntries(Object.entries(isObj(j.integrations) ? j.integrations : {}).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>,
      settings: { desk: str(s.desk, base.settings.desk, 80), signoff: str(s.signoff, base.settings.signoff, 200), includeDecisions: s.includeDecisions !== false },
      onboarding: { dismissed: o.dismissed === true, steps: Object.fromEntries(Object.entries(isObj(o.steps) ? o.steps : {}).filter(([, v]) => v === true)) as Record<string, boolean> },
      nextId: used.reduce((n, id) => Math.max(n, id + 1), count(j.nextId) && j.nextId >= 1 ? j.nextId : 1),
    };
  } catch { return base; }
}

export const nowMs = (s: Pick<State, "clockOrigin">) => SAMPLE_START + Math.max(0, Date.now() - (s.clockOrigin || Date.now()));
export const nowIso = (s: Pick<State, "clockOrigin">) => new Date(nowMs(s)).toISOString();
/** Sample meetings live on the sample clock; the person's own meetings use their real calendar. */
export const todayFor = (s: Pick<State, "clockOrigin">, m: Pick<Meeting, "isSample">) => {
  if (m.isSample) return new Date(nowMs(s)).toISOString().slice(0, 10);
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
};
export const me = (s: State) => s.members.find((m) => m.id === s.me) ?? null;

export type Permission = "edit" | "approve" | "team" | "admin";
/** Mock role permissions, enforced in the browser only. A real product would also enforce them on a server. */
export function can(role: Role | undefined, p: Permission): boolean {
  if (role === "admin") return true;
  if (role === "manager") return p === "edit" || p === "approve";
  return role === "member" && p === "edit";
}
export const allowed = (s: State, p: Permission) => can(me(s)?.role, p);
