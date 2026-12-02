// Read-only share links. The summary travels inside the link itself: no server, no transcript, no quotes, no email addresses.
import { isIso } from "./dates";
import { openAmbiguities, type Meeting } from "./types";

export type SharedRow = [text: string, owner: string, due: string, state: "open" | "done" | "needs a call"];
export type Shared = { v: 1; title: string; date: string; sample: boolean; decisions: string[]; actions: SharedRow[] };
const MAX_LINK = 24_000;

export function summaryOf(m: Meeting): Shared {
  return {
    v: 1, title: m.title.slice(0, 120), date: m.date, sample: m.isSample,
    decisions: m.items.filter((i) => i.kind === "decision").slice(0, 30).map((d) => d.text.slice(0, 300)),
    actions: m.items.filter((i) => i.kind === "action").slice(0, 60).map((a): SharedRow => [a.text.slice(0, 300), a.owner ?? "", a.due ?? "", a.done ? "done" : openAmbiguities(a).length ? "needs a call" : "open"]),
  };
}
const toB64 = (s: string) => { let b = ""; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
/** Returns null when the meeting is too large to fit in a link. */
export const encodeShare = (x: Shared): string | null => { const out = toB64(JSON.stringify(x)); return out.length <= MAX_LINK ? out : null; };
const str = (v: unknown, n: number): v is string => typeof v === "string" && v.length <= n;
/** The link is untrusted input: anything unexpected returns null. */
export function decodeShare(raw: string): Shared | null {
  if (!raw || raw.length > MAX_LINK) return null;
  try {
    const j = JSON.parse(fromB64(raw)) as Shared;
    const ok = j?.v === 1 && str(j.title, 120) && str(j.date, 10) && isIso(j.date) && typeof j.sample === "boolean" &&
      Array.isArray(j.decisions) && j.decisions.length <= 30 && j.decisions.every((d) => str(d, 300)) &&
      Array.isArray(j.actions) && j.actions.length <= 60 && j.actions.every((a) => Array.isArray(a) && a.length === 4 && str(a[0], 300) && str(a[1], 120) && str(a[2], 10) && (a[2] === "" || isIso(a[2])) && ["open", "done", "needs a call"].includes(a[3]));
    return ok ? j : null;
  } catch { return null; }
}
