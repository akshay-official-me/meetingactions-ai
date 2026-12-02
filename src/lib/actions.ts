import { allowed, emptyCompose, isObj, MAX_AUDIT, MAX_BODY, MAX_ITEMS, MAX_MEETINGS, MAX_STORED_BODY, MAX_SUBJECT, MAX_TEXT, me, ROLE_LABEL, safeName, type Compose, type Role, type Settings, type State } from "./db";
import { buildDraft, draftOwners, draftState, factsPrint, handWritten } from "./email";
import { formatDate, isIso } from "./dates";
import { MAX_CHARS, normalise, parseTranscript, quoteInLine } from "./transcript";
import { openAmbiguities, type DraftState, type EngineInfo, type Item, type Meeting } from "./types";

export type Result = { s: State; error?: string };
export type Ref = { m: string; i: string };

const DENIED = "Your role cannot do this. Sign in as a role that can.";
const GONE = "That meeting is no longer here.";
const ARCHIVED = "This meeting is archived. Restore it to change it.";
const fail = (s: State, error: string): Result => ({ s, error });
const now = () => new Date().toISOString();

export function addAudit(s: State, meeting: string, type: string, detail: string): State {
  const entry = { id: s.nextId, at: now(), meeting, type, detail: detail.slice(0, 600), actor: me(s)?.name ?? "System" };
  return { ...s, nextId: s.nextId + 1, audit: [...s.audit, entry].slice(-MAX_AUDIT) };
}
export function addNotice(s: State, title: string, body: string, href?: string): State {
  return { ...s, nextId: s.nextId + 1, notices: [{ id: s.nextId, at: now(), title, body: body.slice(0, MAX_TEXT), href }, ...s.notices].slice(0, 40) };
}

/**
 * Removes every approval that no longer matches what was approved, or that is now blocked.
 * Runs after every change, so restoring, reopening or undoing can never bring an old approval back to life.
 */
export function voidStale(s: State): State {
  let n = s;
  for (const m of Object.values(s.meetings)) {
    for (const owner of Object.keys(m.drafts)) {
      const d = m.drafts[owner];
      if (d.status !== "approved" || buildDraft(m, owner, s.settings).status === "approved") continue;
      const next: DraftState = { ...d, status: "pending" };
      delete next.approvedPrint; delete next.approvedAt; delete next.approvedBy;
      const cur = n.meetings[m.id];
      n = { ...n, meetings: { ...n.meetings, [m.id]: { ...cur, drafts: { ...cur.drafts, [owner]: next } } } };
      n = addAudit(n, m.id, "approval withdrawn", `Approval for ${owner} withdrawn because what was approved changed`);
      n = addNotice(n, "Approval withdrawn", `${owner}'s draft in ${m.title} changed and needs a fresh approval.`, `/app/meeting/?id=${m.id}&tab=emails`);
    }
  }
  return n;
}

const put = (s: State, m: Meeting): State => ({ ...s, meetings: { ...s.meetings, [m.id]: m } });
function open(s: State, id: string): { m: Meeting } | { error: string } {
  if (!allowed(s, "edit")) return { error: DENIED };
  if (!Object.hasOwn(s.meetings, id)) return { error: GONE };
  const m = s.meetings[id];
  return m.archived ? { error: ARCHIVED } : { m };
}

/* ---------- session ---------- */
export function signIn(s: State, id: string): Result {
  const who = s.members.find((m) => m.id === id && m.status === "active");
  if (!who) return fail(s, "That person cannot sign in.");
  return { s: addAudit({ ...s, me: id }, "", "signed in", `${who.name} signed in as ${ROLE_LABEL[who.role]} (demo, no password)`) };
}
/** A local demo profile: no password and no server. The person becomes admin of the copy in this browser. */
export function signUp(s: State, f: { name: string; email: string }): Result {
  const name = f.name.trim(), email = f.email.trim();
  if (!safeName(name) || name.length > 80) return fail(s, "Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail(s, "Enter a valid email address.");
  if (s.members.some((m) => m.email.toLowerCase() === email.toLowerCase())) return fail(s, "That email already has a profile here. Pick it from the list.");
  const id = `u-${s.nextId}`;
  const n: State = { ...s, me: id, nextId: s.nextId + 1, members: [...s.members, { id, name, email, role: "admin", status: "active" }], onboarding: { dismissed: false, steps: {} } };
  return { s: addAudit(n, "", "signed up", `${name} created a demo profile`) };
}
export const signOut = (s: State): Result => ({ s: { ...s, me: null } });

/* ---------- meetings ---------- */
export function saveCompose(s: State, p: Partial<Compose>): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  return { s: { ...s, compose: { ...s.compose, ...p, transcript: (p.transcript ?? s.compose.transcript).slice(0, MAX_CHARS) } } };
}

const renumber = (s: State, items: Item[]): { items: Item[]; s: State } => {
  let id = s.nextId;
  const out = items.slice(0, MAX_ITEMS).map((it) => ({ ...it, id: `i-${id++}` }));
  return { items: out, s: { ...s, nextId: id } };
};

export type NewMeeting = { title: string; series: string; date: string; transcript: string; isSample: boolean };
export function addMeeting(s: State, f: NewMeeting, items: Item[], engine: EngineInfo): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  if (!f.transcript.trim()) return fail(s, "Add a transcript first.");
  if (!isIso(f.date)) return fail(s, "Choose the meeting date, so dates like “by Friday” can be worked out.");
  if (Object.keys(s.meetings).length >= MAX_MEETINGS) return fail(s, `This browser demo holds ${MAX_MEETINGS} meetings. Delete one first.`);
  const r = renumber(s, items);
  const id = `m-${r.s.nextId}`;
  const m: Meeting = {
    id, title: f.title.trim().slice(0, 120) || "Untitled meeting", series: f.series.trim().slice(0, 80), date: f.date, transcript: f.transcript.slice(0, MAX_CHARS),
    isSample: f.isSample, items: r.items, engine, drafts: {}, archived: false, starred: false, createdAt: now(),
  };
  const n: State = { ...put({ ...r.s, nextId: r.s.nextId + 1 }, m), order: [id, ...r.s.order], compose: s.compose.transcript === f.transcript ? emptyCompose() : s.compose, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, meeting: true } } };
  return { s: addAudit(n, id, "meeting read", `${engine.label}: ${count(r.items)}`), id };
}
const count = (items: Item[]) => `${items.filter((i) => i.kind === "action").length} actions, ${items.filter((i) => i.kind === "decision").length} decisions`;

export function updateDetails(s: State, id: string, f: { title: string; series: string; date: string }): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (!f.title.trim()) return fail(s, "Give the meeting a title.");
  if (!isIso(f.date)) return fail(s, "Choose a valid meeting date.");
  const m = { ...o.m, title: f.title.trim().slice(0, 120), series: f.series.trim().slice(0, 80), date: f.date };
  return { s: addAudit(put(s, m), id, "details", `Meeting details saved: ${m.title}, ${formatDate(m.date)}`) };
}
export function toggleStar(s: State, id: string): Result {
  if (!allowed(s, "edit") || !Object.hasOwn(s.meetings, id)) return fail(s, DENIED);
  return { s: put(s, { ...s.meetings[id], starred: !s.meetings[id].starred }) };
}
export function setArchived(s: State, ids: string[], archived: boolean): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  let n = s;
  for (const id of ids) {
    if (!Object.hasOwn(n.meetings, id) || n.meetings[id].archived === archived) continue;
    n = addAudit(put(n, { ...n.meetings[id], archived }), id, archived ? "archived" : "restored", `${n.meetings[id].title} ${archived ? "archived" : "restored"}`);
  }
  return n === s ? fail(s, "Nothing to change.") : { s: n };
}
export function deleteMeeting(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can delete a meeting. Archive it instead.");
  if (!Object.hasOwn(s.meetings, id)) return fail(s, GONE);
  const meetings = { ...s.meetings };
  const title = meetings[id].title;
  delete meetings[id];
  return { s: addAudit({ ...s, meetings, order: s.order.filter((i) => i !== id) }, id, "deleted", `${title} deleted`) };
}

/* ---------- items ---------- */
const HAND = { text: "humanText", owner: "humanOwner", due: "humanDue" } as const;
const STAMPED = [["text", "textRev"], ["owner", "ownerRev"], ["due", "dueRev"], ["done", "doneRev"]] as const;
function change(s: State, ref: Ref, f: (it: Item) => Item, type: string, detail: (it: Item) => string): Result {
  const o = open(s, ref.m); if ("error" in o) return fail(s, o.error);
  const it = o.m.items.find((i) => i.id === ref.i);
  if (!it) return fail(s, "That item is no longer here.");
  const next: Item = { ...f(it) };
  for (const [field, rev] of STAMPED) if (next[field] !== it[field] || (field !== "done" && next[HAND[field]] !== it[HAND[field]])) next[rev] = s.nextId;
  return { s: addAudit(put(s, { ...o.m, items: o.m.items.map((i) => (i.id === it.id ? next : i)) }), ref.m, type, detail(next)) };
}
export function setOwner(s: State, ref: Ref, owner: string | null): Result {
  if (owner !== null && !safeName(owner)) return fail(s, "That name cannot be used.");
  return change(s, ref, (it) => ({ ...it, owner, humanOwner: true }), "owner", (it) => `${it.text}: owner set to ${owner ?? "nobody"} by a person`);
}
export function setDue(s: State, ref: Ref, due: string | null): Result {
  if (due !== null && !isIso(due)) return fail(s, "Choose a valid date.");
  return change(s, ref, (it) => { const n: Item = { ...it, due, humanDue: true }; delete n.dueNote; return n; }, "due", (it) => `${it.text}: ${due ? `due date set to ${formatDate(due)}` : "marked as no due date"} by a person`);
}
export function setText(s: State, ref: Ref, text: string): Result {
  const t = text.trim().slice(0, MAX_TEXT);
  if (!t) return fail(s, "The wording cannot be empty.");
  return change(s, ref, (it) => ({ ...it, text: t, humanText: true }), "wording", () => `Wording changed to: ${t}`);
}
export function setDone(s: State, ref: Ref, done: boolean): Result {
  return change(s, ref, (it) => { const n: Item = { ...it, done, doneAt: done ? now() : undefined }; return n; }, done ? "done" : "reopened", (it) => `${it.text}: ${done ? "marked done" : "reopened"}`);
}
/** Applies one change to many actions. Items in archived or missing meetings are skipped and reported. */
export function bulk(s: State, refs: Ref[], f: (s: State, r: Ref) => Result): Result & { changed: number; skipped: number } {
  let n = s, changed = 0, error: string | undefined;
  for (const r of refs) { const x = f(n, r); if (x.error) error = x.error; else { n = x.s; changed++; } }
  return { s: n, changed, skipped: refs.length - changed, error: changed ? undefined : error ?? "Nothing selected." };
}
export function addItem(s: State, id: string, f: { line: number; kind: Item["kind"]; text: string; owner: string | null; due: string | null }): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const line = parseTranscript(o.m.transcript).lines[f.line - 1];
  const text = f.text.trim().slice(0, MAX_TEXT);
  if (!line || !line.text) return fail(s, "Choose a transcript line as evidence.");
  if (!text) return fail(s, "Write what has to happen.");
  if ((f.owner !== null && !safeName(f.owner)) || (f.due !== null && !isIso(f.due))) return fail(s, "Check the owner and the date.");
  if (o.m.items.length >= MAX_ITEMS) return fail(s, "This meeting is full.");
  const action = f.kind === "action";
  const it: Item = {
    id: `i-${s.nextId}`, kind: f.kind, text, owner: action ? f.owner : null, due: action ? f.due : null, manual: true, humanText: true,
    humanOwner: action && f.owner !== null, humanDue: action && f.due !== null,
    ambiguities: !action ? [] : [
      ...(f.owner ? [] : [{ field: "owner" as const, code: "owner-unset", reason: "No owner was chosen." }]),
      ...(f.due ? [] : [{ field: "due" as const, code: "due-missing", reason: "No due date was chosen." }]),
    ],
    evidence: [{ line: line.n, quote: line.text.slice(0, 600) }], rule: "added by a person",
  };
  return { s: addAudit(put({ ...s, nextId: s.nextId + 1 }, { ...o.m, items: [...o.m.items, it] }), id, "item added", `${f.kind} added from line ${line.n}: ${text}`) };
}
export function removeItem(s: State, ref: Ref): Result {
  const o = open(s, ref.m); if ("error" in o) return fail(s, o.error);
  const it = o.m.items.find((i) => i.id === ref.i);
  if (!it) return fail(s, "That item is no longer here.");
  return { s: addAudit(put(s, { ...o.m, items: o.m.items.filter((i) => i.id !== ref.i) }), ref.m, "item removed", `Removed: ${it.text}`) };
}

/* ---------- re-reading a transcript ---------- */
const touched = (it: Item) => !!(it.manual || it.done || it.humanOwner || it.humanDue || it.humanText);
const matchKey = (it: Item) => `${it.kind}|${normalise(it.evidence[0].quote)}`;

/** Combines a new reading with the old one. A person's choices follow the same quoted words; anything that cannot follow is listed in `lost`. */
export function mergeReading(old: Item[], fresh: Item[], transcript: string): { items: Item[]; lost: string[] } {
  const { lines } = parseTranscript(transcript);
  const pool = new Map<string, Item[]>();
  for (const it of old) if (!it.manual) pool.set(matchKey(it), [...(pool.get(matchKey(it)) ?? []), it]);
  const used = new Set<Item>();
  const items = fresh.map((f) => {
    const prev = pool.get(matchKey(f))?.shift();
    if (!prev) return { ...f, id: "" };
    used.add(prev);
    return {
      ...f, id: prev.id, done: prev.done, doneAt: prev.doneAt,
      ...(prev.humanOwner ? { owner: prev.owner, humanOwner: true } : {}),
      ...(prev.humanDue ? { due: prev.due, humanDue: true, dueNote: undefined } : {}),
      ...(prev.humanText ? { text: prev.text, humanText: true } : {}),
    };
  });
  for (const it of old.filter((i) => i.manual)) {
    const line = lines.find((l) => quoteInLine(l, it.evidence[0].quote));
    if (line) { used.add(it); items.push({ ...it, evidence: [{ ...it.evidence[0], line: line.n }] }); }
  }
  return { items, lost: old.filter((i) => touched(i) && !used.has(i)).map((i) => i.text) };
}
export function saveTranscriptEdit(s: State, id: string, text: string | null): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const m = { ...o.m };
  if (text === null || text === m.transcript) delete m.transcriptEdit; else m.transcriptEdit = text.slice(0, MAX_CHARS);
  return { s: put(s, m) };
}
export type Reading = { transcript: string; items: Item[]; engine: EngineInfo; /** The saved items the reading started from. */ from: string };
export const itemsPrint = (m: Meeting) => JSON.stringify(m.items);
/** Applies a new reading. `agreed` lists the choices the person has accepted losing. */
export function applyReading(s: State, id: string, r: Reading, agreed: string[] = []): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (r.from !== itemsPrint(o.m)) return fail(s, "The meeting changed while it was being read. Nothing was replaced. Run it again.");
  const merged = mergeReading(o.m.items, r.items, r.transcript);
  const left = [...agreed];
  for (const t of merged.lost) { const k = left.indexOf(t); if (k < 0) return fail(s, `Reading again would drop your changes to: ${merged.lost.join("; ")}`); left.splice(k, 1); }
  let nextId = s.nextId;
  const items = merged.items.slice(0, MAX_ITEMS).map((i) => (i.id ? i : { ...i, id: `i-${nextId++}` }));
  const m: Meeting = { ...o.m, transcript: r.transcript.slice(0, MAX_CHARS), isSample: o.m.isSample && r.transcript === o.m.transcript, items, engine: r.engine };
  delete m.transcriptEdit;
  return { s: addAudit(put({ ...s, nextId }, m), id, "read again", `${r.engine.label}: ${count(items)}${merged.lost.length ? `; ${merged.lost.length} earlier change(s) dropped with your agreement` : ""}`) };
}

/* ---------- follow-up drafts ---------- */
const setDraft = (s: State, m: Meeting, owner: string, d: DraftState) => put(s, { ...m, drafts: { ...m.drafts, [owner]: d } });
function target(s: State, id: string, owner: string): { m: Meeting; d: DraftState } | { error: string } {
  const o = open(s, id); if ("error" in o) return o;
  if (!draftOwners(o.m).includes(owner)) return { error: "There is no draft for that person." };
  return { m: o.m, d: draftState(o.m, owner) ?? { status: "pending" } };
}
export function saveDraft(s: State, id: string, owner: string, text: { subject: string; body: string }): Result {
  const t = target(s, id, owner); if ("error" in t) return fail(s, t.error);
  const cur = buildDraft(t.m, owner, s.settings);
  // Over-long text is refused whole, never cut. A long generated message may still be trimmed.
  const tooLong = (next: string, was: string, max: number) => next.length > max && next.length > was.length;
  if (tooLong(text.subject, cur.subject, MAX_SUBJECT)) return fail(s, `The subject can be ${MAX_SUBJECT} characters at most. Nothing was changed.`);
  if (tooLong(text.body, cur.body, MAX_BODY) || text.body.length > MAX_STORED_BODY) return fail(s, `The message can be ${MAX_BODY.toLocaleString("en-GB")} characters at most; that was ${text.body.length.toLocaleString("en-GB")}. Nothing was changed.`);
  const { subject, body } = text;
  if (subject === cur.subject && body === cur.body) return { s };
  const next: DraftState = { status: "pending", subject, body, basis: handWritten(t.d) ? t.d.basis : cur.facts };
  const n = setDraft(s, t.m, owner, next);
  const last = s.audit[s.audit.length - 1];
  const detail = `Draft for ${owner} edited by hand${cur.status === "approved" ? "; approval withdrawn" : ""}`;
  // Typing saves on every change, so repeated edits share one log line.
  return { s: last && last.meeting === id && last.type === "draft edited" && last.detail.startsWith(`Draft for ${owner} `) ? n : addAudit(n, id, "draft edited", detail) };
}
/** The person has checked their own text against the changed facts and wants to keep it. */
export function keepDraft(s: State, id: string, owner: string): Result {
  const t = target(s, id, owner); if ("error" in t) return fail(s, t.error);
  return { s: addAudit(setDraft(s, t.m, owner, { ...t.d, status: "pending", basis: factsPrint(t.m, owner, s.settings) }), id, "draft kept", `Hand-written draft for ${owner} confirmed against the current facts`) };
}
export function replaceDraft(s: State, id: string, owner: string): Result {
  const t = target(s, id, owner); if ("error" in t) return fail(s, t.error);
  return { s: addAudit(setDraft(s, t.m, owner, { status: "pending" }), id, "draft replaced", `Draft for ${owner} rebuilt from the meeting facts`) };
}
/** `seen` is the fingerprint of the text the person was looking at when they clicked. */
export function decideDraft(s: State, id: string, owner: string, status: DraftState["status"], seen: string): Result {
  const t = target(s, id, owner); if ("error" in t) return fail(s, t.error);
  if (!allowed(s, "approve")) return fail(s, "Only a manager or the admin can approve or reject drafts.");
  const d = buildDraft(t.m, owner, s.settings);
  if (d.print !== seen) return fail(s, "The draft changed since you looked at it. Read it again, then decide.");
  if (status === "approved" && d.blockers.length) return fail(s, d.blockers[0]);
  const next: DraftState = { ...t.d, status };
  delete next.approvedPrint; delete next.approvedAt; delete next.approvedBy;
  if (status === "approved") Object.assign(next, { approvedPrint: d.print, approvedBy: me(s)!.name, approvedAt: now() });
  const word = status === "approved" ? "approved" : status === "rejected" ? "rejected" : "reopened";
  const n = status === "approved" ? { ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, approve: true } } } : s;
  return { s: addAudit(setDraft(n, t.m, owner, next), id, `draft ${word}`, `Follow-up for ${owner} ${word}`) };
}
/** Re-checks against the latest saved state at the moment of copying or downloading. */
export function releasable(s: State, id: string, owner: string, seen: string) {
  if (!me(s) || !Object.hasOwn(s.meetings, id)) return null;
  const d = buildDraft(s.meetings[id], owner, s.settings);
  return d.status === "approved" && d.print === seen ? d : null;
}

/* ---------- workspace ---------- */
export function inviteMember(s: State, f: { name: string; email: string; role: Role }): Result {
  if (!allowed(s, "team")) return fail(s, "Only the admin can manage the team.");
  const name = f.name.trim(), email = f.email.trim();
  if (!safeName(name) || name.length > 80) return fail(s, "Enter a name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail(s, "Enter a valid email address.");
  if (s.members.some((m) => m.email.toLowerCase() === email.toLowerCase())) return fail(s, "That email is already on the team.");
  if (!Object.hasOwn(ROLE_LABEL, f.role)) return fail(s, "Choose a role.");
  const n = { ...s, nextId: s.nextId + 1, members: [...s.members, { id: `u-${s.nextId}`, name, email, role: f.role, status: "invited" as const }] };
  return { s: addAudit(n, "", "member invited", `${name} added as ${ROLE_LABEL[f.role]} (no email is sent in this demo)`) };
}
const lastAdmin = (s: State, id: string) => !s.members.some((m) => m.id !== id && m.role === "admin" && m.status === "active");
export function setRole(s: State, id: string, role: Role): Result {
  if (!allowed(s, "team")) return fail(s, "Only the admin can manage the team.");
  const who = s.members.find((m) => m.id === id);
  if (!who || !Object.hasOwn(ROLE_LABEL, role)) return fail(s, "That person is no longer here.");
  if (role !== "admin" && lastAdmin(s, id)) return fail(s, "The workspace needs at least one admin.");
  return { s: addAudit({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, role } : m)) }, "", "role changed", `${who.name} is now ${ROLE_LABEL[role]}`) };
}
export function removeMember(s: State, id: string): Result {
  if (!allowed(s, "team")) return fail(s, "Only the admin can manage the team.");
  const who = s.members.find((m) => m.id === id);
  if (!who) return fail(s, "That person is no longer here.");
  if (id === s.me) return fail(s, "You cannot remove yourself.");
  if (lastAdmin(s, id)) return fail(s, "The workspace needs at least one admin.");
  return { s: addAudit({ ...s, members: s.members.filter((m) => m.id !== id) }, "", "member removed", `${who.name} removed from the team`) };
}
export function saveSettings(s: State, f: Settings): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change workspace settings.");
  if (!f.desk.trim()) return fail(s, "Enter a workspace name.");
  return { s: addAudit({ ...s, settings: { desk: f.desk.trim().slice(0, 80), signoff: f.signoff.trim().slice(0, 200), includeDecisions: f.includeDecisions } }, "", "settings", "Workspace settings saved") };
}
export function addApiKey(s: State, name: string, secret: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  if (!name.trim()) return fail(s, "Name the key.");
  // Only a short prefix is kept; the full demo key is shown once and then forgotten.
  const key = { id: `k-${s.nextId}`, name: name.trim().slice(0, 60), prefix: secret.slice(0, 10), createdAt: now() };
  return { s: addAudit({ ...s, nextId: s.nextId + 1, apiKeys: [...s.apiKeys, key] }, "", "key created", `Demo key “${key.name}” created`) };
}
export function revokeApiKey(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  const k = s.apiKeys.find((x) => x.id === id);
  if (!k) return fail(s, "That key is already gone.");
  return { s: addAudit({ ...s, apiKeys: s.apiKeys.filter((x) => x.id !== id) }, "", "key revoked", `Demo key “${k.name}” revoked`) };
}
export function setIntegration(s: State, id: string, on: boolean): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change integrations.");
  return { s: addAudit({ ...s, integrations: { ...s.integrations, [id]: on } }, "", "integration", `${id}: simulated connection turned ${on ? "on" : "off"}`) };
}
export const markStep = (s: State, step: string): Result => ({ s: s.onboarding.steps[step] ? s : { ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, [step]: true } } } });
export const dismissOnboarding = (s: State): Result => ({ s: { ...s, onboarding: { ...s.onboarding, dismissed: true } } });
export const readNotices = (s: State): Result => ({ s: { ...s, notices: s.notices.map((n) => ({ ...n, read: true })) } });

/* ---------- undo ---------- */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const keyed = (v: unknown): v is { id: unknown }[] => Array.isArray(v) && v.every((x) => isObj(x) && "id" in x);
/** Fields that only make sense together, such as a value and the flag saying a person wrote it. */
const ITEM_UNITS = [["text", "humanText", "textRev"], ["owner", "humanOwner", "ownerRev"], ["due", "humanDue", "dueNote", "dueRev"], ["done", "doneAt", "doneRev"]];
const DRAFT_UNITS = [["subject", "body", "basis"]];
const unitsOf = (v: Record<string, unknown>) => ("kind" in v && "evidence" in v ? ITEM_UNITS : v.status === "pending" || v.status === "approved" || v.status === "rejected" ? DRAFT_UNITS : []);

/** Reverts only what one change altered, and only where nothing newer has altered it since. */
function revert(before: unknown, after: unknown, current: unknown, skipped: { n: number }): unknown {
  if (same(before, after)) return current;
  if (same(current, after)) return before;
  if (keyed(before) && keyed(after) && keyed(current)) {
    const map = (l: { id: unknown }[]) => Object.fromEntries(l.map((x) => [String(x.id), x]));
    const merged = revert(map(before), map(after), map(current), skipped) as Record<string, { id: unknown } | undefined>;
    const order = [...new Set([...current, ...before].map((x) => String(x.id)))];
    return order.flatMap((k) => (merged[k] ? [merged[k]] : []));
  }
  if (isObj(before) && isObj(after) && isObj(current)) {
    const out: Record<string, unknown> = {};
    const grouped = new Set<string>();
    for (const unit of unitsOf(current)) {
      const pick = (o: Record<string, unknown>) => unit.map((k) => o[k] || null);
      let from = current;
      if (!same(pick(before), pick(after))) { if (same(pick(current), pick(after))) from = before; else skipped.n++; }
      for (const k of unit) { grouped.add(k); if (from[k] !== undefined) out[k] = from[k]; }
    }
    for (const k of new Set([...Object.keys(before), ...Object.keys(after), ...Object.keys(current)])) {
      if (grouped.has(k)) continue;
      const v = revert(before[k], after[k], current[k], skipped);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  skipped.n++;
  return current;
}
export function undoChange(current: State, before: State, after: State): Result & { skipped: number } {
  if (!current.me || current.me !== after.me || !allowed(current, "edit")) return { s: current, error: "Sign in as the same person to undo this.", skipped: 0 };
  const strip = (s: State) => ({ meetings: s.meetings, order: s.order, members: s.members, apiKeys: s.apiKeys, integrations: s.integrations, settings: s.settings, compose: s.compose });
  const skipped = { n: 0 };
  const r = revert(strip(before), strip(after), strip(current), skipped) as ReturnType<typeof strip>;
  const meetings: Record<string, Meeting> = {};
  for (const [id, m] of Object.entries(r.meetings)) {
    // Undo can take an approval away but never hand one back: that takes a fresh look.
    const drafts = Object.fromEntries(Object.entries(m.drafts).map(([o, d]) => {
      const live = current.meetings[id] && draftState(current.meetings[id], o);
      if (d.status !== "approved" || (live?.status === "approved" && live.approvedPrint === d.approvedPrint)) return [o, d];
      const p: DraftState = { ...d, status: "pending" };
      delete p.approvedPrint; delete p.approvedAt; delete p.approvedBy;
      return [o, p];
    }));
    meetings[id] = { ...m, drafts };
  }
  const order = [...new Set([...r.order, ...Object.keys(meetings)])].filter((i) => Object.hasOwn(meetings, i));
  return { s: addAudit({ ...current, ...r, meetings, order }, "", "undo", "Last change undone"), skipped: skipped.n };
}
export const needsCall = (it: Item) => it.kind === "action" && openAmbiguities(it).length > 0;
