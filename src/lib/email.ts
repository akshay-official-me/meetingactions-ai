import { formatDate } from "./dates";
import { SAMPLE_ATTENDEES } from "./sample";
import { openAmbiguities, type DraftState, type Item, type Meeting } from "./types";
import type { Settings } from "./db";

export type Draft = {
  owner: string; to: string; subject: string; body: string; itemIds: string[]; blockers: string[];
  status: DraftState["status"]; edited: boolean;
  /** The facts changed after the hand-written text was written. */
  stale: boolean;
  /** Fingerprint of everything an approval covers. */
  print: string;
  /** Fingerprint of the meeting facts behind the draft. */
  facts: string;
  approvedBy?: string; approvedAt?: string;
};

export function hashText(s: string): string {
  let h = 5381, g = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = ((h << 5) + h + c) | 0; g = Math.imul(g ^ c, 0x01000193); }
  return `${(h >>> 0).toString(36)}-${(g >>> 0).toString(36)}-${s.length.toString(36)}`;
}

const firstName = (n: string) => n.split(" ")[0];
export const ownerItems = (m: Pick<Meeting, "items">, owner: string) => m.items.filter((i) => i.kind === "action" && i.owner === owner);

export function factsPrint(m: Meeting, owner: string, s: Settings): string {
  const row = (i: Item) => [i.id, i.text, i.owner, i.due, !!i.done, openAmbiguities(i).map((a) => a.code), i.evidence.map((e) => [e.line, e.quote])];
  return hashText(JSON.stringify([m.title, m.date, m.isSample, ownerItems(m, owner).map(row), s.includeDecisions ? m.items.filter((i) => i.kind === "decision").map(row) : [], s.signoff, s.includeDecisions]));
}

/** Draft text for one owner. Only actions whose owner is set appear. Nothing here is ever sent. */
export function generateDraft(owner: string, m: Meeting, s: Settings): { subject: string; body: string } {
  const lines = [`Hi ${firstName(owner)},`, "", `Here is what we noted for you from ${m.title} on ${formatDate(m.date)}.`, "", "Your actions:"];
  for (const a of ownerItems(m, owner)) {
    const due = a.due ? `due ${formatDate(a.due)}` : "no due date set";
    lines.push(`- ${a.text} (${a.done ? "done; " : ""}${due}; transcript line ${a.evidence.map((e) => e.line).join(", ")})`);
  }
  const decisions = m.items.filter((i) => i.kind === "decision");
  if (s.includeDecisions && decisions.length) { lines.push("", "Decisions made:"); for (const d of decisions) lines.push(`- ${d.text}`); }
  lines.push("", "If anything above is wrong, reply and I will correct it.", "", s.signoff);
  return { subject: `Your actions from ${m.title} (${formatDate(m.date)})`, body: lines.join("\n") };
}

export const draftState = (m: Meeting, owner: string): DraftState | undefined => (Object.hasOwn(m.drafts, owner) ? m.drafts[owner] : undefined);
export const handWritten = (d: DraftState | undefined) => d?.subject !== undefined || d?.body !== undefined;

/** Everyone with an action, plus anyone whose hand-written draft would otherwise disappear from view. */
export function draftOwners(m: Meeting): string[] {
  const withActions = m.items.filter((i) => i.kind === "action" && i.owner).map((i) => i.owner as string);
  return [...new Set([...withActions, ...Object.keys(m.drafts).filter((o) => handWritten(m.drafts[o]))])];
}

export function buildDraft(m: Meeting, owner: string, s: Settings): Draft {
  const g = generateDraft(owner, m, s);
  const st = draftState(m, owner);
  const subject = st?.subject ?? g.subject;
  const body = st?.body ?? g.body;
  const to = m.isSample && Object.hasOwn(SAMPLE_ATTENDEES, owner) ? SAMPLE_ATTENDEES[owner] : "";
  const facts = factsPrint(m, owner, s);
  const mine = ownerItems(m, owner);
  const stale = handWritten(st) && st?.basis !== facts;
  const blockers: string[] = [];
  if (m.archived) blockers.push("This meeting is archived. Restore it before approving anything.");
  if (!mine.length) blockers.push(`No action is assigned to ${owner} any more.`);
  for (const a of mine) for (const o of openAmbiguities(a)) if (o.field === "due" && o.code === "due-vague") blockers.push(`"${a.text}": ${o.reason}`);
  if (stale) blockers.push("The meeting facts changed after this text was written. Check it, then keep it or replace it.");
  if (!subject.trim() || !body.trim()) blockers.push("The subject and the message cannot be empty.");
  const print = hashText(JSON.stringify([to, subject, body, facts]));
  const status = st?.status === "approved" && (st.approvedPrint !== print || blockers.length) ? "pending" : st?.status ?? "pending";
  return { owner, to, subject, body, itemIds: mine.map((i) => i.id), blockers, status, edited: handWritten(st), stale, print, facts, approvedBy: st?.approvedBy, approvedAt: st?.approvedAt };
}
export const buildDrafts = (m: Meeting, s: Settings): Draft[] => draftOwners(m).map((o) => buildDraft(m, o, s));

const safeHeader = (s: string) => s.replace(/[\r\n\u2028\u2029]+/g, " ").replace(/\u0000/g, "").trim();
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

/** .eml file marked X-Unsent so mail apps open it as an unsent draft. Header values cannot carry extra headers. */
export function buildEml(d: Pick<Draft, "to" | "subject" | "body">): string {
  const subj = safeHeader(d.subject);
  const encSubj = /^[\x20-\x7e]*$/.test(subj) ? subj : `=?UTF-8?B?${b64(subj)}?=`;
  const to = safeHeader(d.to).replace(/[<>",;]/g, "");
  const head = [...(to ? [`To: ${to}`] : []), `Subject: ${encSubj}`, "X-Unsent: 1", "MIME-Version: 1.0", 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64"];
  const body = b64(d.body.replace(/\r?\n/g, "\r\n")).replace(/.{1,76}/g, "$&\r\n");
  return head.join("\r\n") + "\r\n\r\n" + body;
}
