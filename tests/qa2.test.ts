// QA round of 2 Dec 2026: one block per defect.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { MAX_BODY, nowIso, parseState, todayFor, type State } from "../src/lib/db";
import { formatDate, isIso } from "../src/lib/dates";
import { buildDraft } from "../src/lib/email";
import { seedState } from "../src/lib/seed";

const M = "m-ops";
const signedIn = () => A.signIn(seedState(), "u-priya").s;
const reload = (s: State) => parseState(JSON.stringify(s));
/** Runs an action like the app does: from reloaded state, remembering before and after for undo. */
const step = (s: State, f: (s: State) => A.Result) => { const before = reload(s); const r = f(before); expect(r.error).toBeUndefined(); return { before, after: A.voidStale(r.s) }; };
const undo = (now: State, x: { before: State; after: State }) => A.undoChange(reload(now), x.before, x.after).s;
const first = (s: State) => s.meetings[M].items.find((i) => i.kind === "action")!;
const ref = (s: State) => ({ m: M, i: first(s).id });

describe("1: an older undo never separates a value from its hand-written flag", () => {
  it("wording", () => {
    const s = signedIn();
    const a = step(s, (x) => A.setText(x, ref(s), "First rewrite"));
    const b = step(a.after, (x) => A.setText(x, ref(s), "Second careful rewrite"));
    expect(first(undo(b.after, a))).toMatchObject({ text: "Second careful rewrite", humanText: true });
  });
  it("owner", () => {
    const s = signedIn();
    const it0 = s.meetings[M].items.find((i) => i.kind === "action" && !i.owner)!;
    const r = { m: M, i: it0.id };
    const a = step(s, (x) => A.setOwner(x, r, "Priya Nair"));
    const b = step(a.after, (x) => A.setOwner(x, r, "Marcus Webb"));
    expect(undo(b.after, a).meetings[M].items.find((i) => i.id === it0.id)).toMatchObject({ owner: "Marcus Webb", humanOwner: true });
  });
  it("due date", () => {
    const s = signedIn();
    const it0 = s.meetings[M].items.find((i) => i.kind === "action" && !i.humanDue)!;
    const r = { m: M, i: it0.id };
    const a = step(s, (x) => A.setDue(x, r, "2026-12-10"));
    const b = step(a.after, (x) => A.setDue(x, r, "2026-12-11"));
    expect(undo(b.after, a).meetings[M].items.find((i) => i.id === it0.id)).toMatchObject({ due: "2026-12-11", humanDue: true });
  });
  it("done keeps its timestamp", async () => {
    const s = signedIn();
    const r = { m: M, i: s.meetings[M].items.find((i) => i.kind === "action" && !i.done)!.id };
    const a = step(s, (x) => A.setDone(x, r, true));
    const b = step(a.after, (x) => A.setDone(x, r, false));
    await new Promise((f) => setTimeout(f, 5));
    const c = step(b.after, (x) => A.setDone(x, r, true));
    const got = undo(c.after, a).meetings[M].items.find((i) => i.id === r.i)!;
    expect(got.done).toBe(true);
    expect(got.doneAt).toBeTruthy();
  });
  it("still undoes the latest change completely", () => {
    const s = signedIn();
    const a = step(s, (x) => A.setText(x, ref(s), "Only rewrite"));
    expect(first(undo(a.after, a))).toMatchObject({ text: first(s).text, humanText: false });
  });
});

describe("2: damaged numbers and dates cannot break a screen", () => {
  const damaged = (f: (j: any) => void) => { const j = JSON.parse(JSON.stringify(signedIn())); f(j); return parseState(JSON.stringify(j)); }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const printable = (t: string) => expect(() => formatDate(t.slice(0, 10))).not.toThrow();
  it.each([-1e18, 1e18, -1, "x", null])("clock origin %s", (v) => {
    const s = damaged((j) => { j.clockOrigin = v; });
    expect(() => nowIso(s)).not.toThrow();
    expect(isIso(todayFor(s, { isSample: true }))).toBe(true);
  });
  it.each(["2026", "March 1, 2026", "+275760-09-13T00:00:00.000Z", "garbage", 5])("timestamp %s", (v) => {
    const s = damaged((j) => {
      for (const a of j.audit) a.at = v;
      j.notices = [{ id: 900, at: v, title: "n" }];
      j.apiKeys = [{ id: "k-1", name: "k", createdAt: v }];
      const m = j.meetings[M]; m.createdAt = v; m.items[0].done = true; m.items[0].doneAt = v;
      m.drafts["Marcus Webb"] = { status: "approved", approvedPrint: "x", approvedBy: "P", approvedAt: v };
    });
    const m = s.meetings[M];
    for (const t of [...s.audit.map((a) => a.at), ...s.notices.map((n) => n.at), s.apiKeys[0].createdAt, m.createdAt, m.items[0].doneAt, m.drafts["Marcus Webb"].approvedAt]) {
      if (t === undefined) continue;
      expect(t).toMatch(/^2\d{3}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
      printable(t);
    }
  });
  it("far-off calendar days are rejected", () => {
    expect(isIso("9999-12-31")).toBe(false);
    expect(damaged((j) => { j.meetings[M].date = "9999-12-31"; }).meetings[M].date).toBe("2026-12-01");
  });
  it.each([1e308, -5, 0.5, "7", 1])("next id %s never collides", (v) => {
    const s = damaged((j) => { j.nextId = v; });
    const n = A.addAudit(s, "", "note", "x");
    const ids = n.audit.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Number.isSafeInteger(n.nextId)).toBe(true);
  });
  it("notice links stay inside the app", () => {
    expect(damaged((j) => { j.notices = [{ id: 1, at: "2026-12-01", title: "n", href: "javascript:alert(1)" }]; }).notices[0].href).toBeUndefined();
  });
});

describe("3: email text is never cut silently", () => {
  const owner = "Marcus Webb";
  const save = (s: State, body: string) => A.saveDraft(s, M, owner, { subject: "s", body });
  it("refuses an over-long paste and keeps the old text", () => {
    const s = save(signedIn(), "kept").s;
    const r = save(s, "A".repeat(11_990) + "\nIMPORTANT END OF MESSAGE");
    expect(r.error).toMatch(/12,000/);
    expect(buildDraft(r.s.meetings[M], owner, r.s.settings).body).toBe("kept");
    expect(A.saveDraft(s, M, owner, { subject: "x".repeat(201), body: "kept" }).error).toMatch(/200/);
  });
  it("a long generated draft survives a subject edit and a reload", () => {
    const s = signedIn();
    const m = s.meetings[M];
    const base = m.items.find((i) => i.owner === owner)!;
    m.items = Array.from({ length: 60 }, (_, n) => ({ ...base, id: `i-9${n}`, text: `${n} `.padEnd(300, "x") }));
    const body = buildDraft(m, owner, s.settings).body;
    expect(body.length).toBeGreaterThan(MAX_BODY);
    const r = A.saveDraft(s, M, owner, { subject: "New subject", body });
    expect(r.error).toBeUndefined();
    expect(buildDraft(reload(r.s).meetings[M], owner, s.settings).body).toBe(body);
    expect(A.saveDraft(r.s, M, owner, { subject: "New subject", body: body.slice(0, -50) }).error).toBeUndefined();
  });
});

// The hydration error shows up in roughly 1 load in 200 under load (scripts/hydration-check.mjs), so the unit run guards its two causes instead.
describe("4: nothing interrupts hydration of the landing page", () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  it("keeps the saved-state watcher out of the root layout", () => expect(read("app/layout.tsx")).not.toMatch(/AISettingsProvider|useDb/));
  it("renders the landing page as a client component", () => expect(read("app/page.tsx").startsWith('"use client";')).toBe(true));
});
