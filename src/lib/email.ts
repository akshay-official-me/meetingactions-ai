import { formatDate } from "./dates";
import { SAMPLE_ATTENDEES } from "./sample";
import { openAmbiguities, type DraftState, type Item } from "./types";

export type Draft = { owner: string; to: string; subject: string; body: string; itemIds: string[]; blockers: string[]; status: "pending" | "approved" | "rejected"; edited: boolean; hash: string };

export function hashText(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const firstName = (n: string) => n.split(" ")[0];

/** Draft text for one owner. Only actions whose owner is set appear. Nothing here is ever sent. */
export function generateDraft(owner: string, items: Item[], title: string, meetingDate: string): { subject: string; body: string; itemIds: string[]; blockers: string[] } {
  const mine = items.filter((i) => i.kind === "action" && i.owner === owner);
  const decisions = items.filter((i) => i.kind === "decision");
  const lines = [`Hi ${firstName(owner)},`, "", `Here is what we noted for you from ${title} on ${formatDate(meetingDate)}.`, "", "Your actions:"];
  const blockers: string[] = [];
  for (const a of mine) {
    const due = a.due ? `due ${formatDate(a.due)}` : "no due date set";
    lines.push(`- ${a.text} (${due}; transcript line ${a.evidence.map((e) => e.line).join(", ")})`);
    for (const o of openAmbiguities(a)) if (o.field === "due" && o.code === "due-vague") blockers.push(`"${a.text}": ${o.reason}`);
  }
  if (decisions.length) {
    lines.push("", "Decisions made:");
    for (const d of decisions) lines.push(`- ${d.text}`);
  }
  lines.push("", "If anything above is wrong, reply and I will correct it.", "", "Thanks");
  return { subject: `Your actions from ${title} (${formatDate(meetingDate)})`, body: lines.join("\n"), itemIds: mine.map((i) => i.id), blockers };
}

export function owners(items: Item[]): string[] {
  return [...new Set(items.filter((i) => i.kind === "action" && i.owner).map((i) => i.owner as string))];
}

/** A draft counts as approved only while its text is exactly what was approved: any later edit, or any change to an item, voids it. */
export function buildDrafts(items: Item[], states: Record<string, DraftState>, title: string, meetingDate: string, isSample: boolean): Draft[] {
  return owners(items).map((owner) => {
    const g = generateDraft(owner, items, title, meetingDate);
    const st = states[owner];
    const subject = st?.subject ?? g.subject;
    const body = st?.body ?? g.body;
    const hash = hashText(subject + "\n" + body);
    let status: Draft["status"] = st?.status ?? "pending";
    if (status === "approved" && st?.approvedHash !== hash) status = "pending";
    return { owner, to: isSample ? SAMPLE_ATTENDEES[owner] ?? "" : "", subject, body, itemIds: g.itemIds, blockers: g.blockers, status, edited: st?.body !== undefined || st?.subject !== undefined, hash };
  });
}

const safeHeader = (s: string) => s.replace(/[\r\n]+/g, " ").replace(/\u0000/g, "").trim();
const b64 = (s: string) => (typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, "utf8").toString("base64"));

/** .eml file marked X-Unsent so mail apps open it as an unsent draft. Header values cannot carry extra headers. */
export function buildEml(d: Pick<Draft, "to" | "subject" | "body">): string {
  const subj = safeHeader(d.subject);
  const encSubj = /^[\x20-\x7e]*$/.test(subj) ? subj : `=?UTF-8?B?${b64(subj)}?=`;
  const to = safeHeader(d.to).replace(/[<>",;]/g, "");
  const head = [...(to ? [`To: ${to}`] : []), `Subject: ${encSubj}`, "X-Unsent: 1", "MIME-Version: 1.0", 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64"];
  const body = b64(d.body.replace(/\r?\n/g, "\r\n")).replace(/.{1,76}/g, "$&\r\n");
  return head.join("\r\n") + "\r\n\r\n" + body;
}
