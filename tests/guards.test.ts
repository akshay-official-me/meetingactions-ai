// One block per defect found in earlier products, so none of them can come back.
import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { KEY, parseState, type State } from "../src/lib/db";
import { actionRows, analytics, carriedOver, draftQueue, filterMeetings, filterRows } from "../src/lib/derive";
import { buildDraft, buildDrafts } from "../src/lib/email";
import { toCsv, toMarkdown } from "../src/lib/export";
import { readWithRules } from "../src/lib/read";
import { ensureWorkspace, seedState } from "../src/lib/seed";
import { decodeShare, encodeShare, summaryOf } from "../src/lib/share";

const M = "m-ops";
const signedIn = (who = "u-priya") => A.signIn(seedState(), who).s;
/** Applies an action the way the app does: result, then withdraw anything stale. */
const run = (r: A.Result) => { expect(r.error).toBeUndefined(); return A.voidStale(r.s); };
const draft = (s: State, owner = "Marcus Webb", m = M) => buildDraft(s.meetings[m], owner, s.settings);
const approve = (s: State, owner = "Marcus Webb", m = M) => run(A.decideDraft(s, m, owner, "approved", draft(s, owner, m).print));
const mine = (s: State, owner = "Marcus Webb", m = M) => s.meetings[m].items.find((i) => i.kind === "action" && i.owner === owner)!;
const ref = (s: State, owner = "Marcus Webb") => ({ m: M, i: mine(s, owner).id });

describe("sample workspace", () => {
  it("is clearly sample data with real history", () => {
    const s = seedState();
    expect(Object.values(s.meetings).every((m) => m.isSample)).toBe(true);
    const a = analytics(s);
    expect(a.overdue).toBeGreaterThan(0);
    expect(a.needsCall).toBeGreaterThan(0);
    expect(a.drafts.approved).toBeGreaterThan(0);
    expect(carriedOver(s, s.meetings[M]).length).toBeGreaterThan(0);
  });
  it("survives a save and reload unchanged, approvals included", () => {
    const s = seedState(1);
    const back = parseState(JSON.stringify(s));
    expect(back.meetings).toMatchObject(JSON.parse(JSON.stringify(s.meetings)));
    expect(draftQueue(back).filter((x) => x.d.status === "approved").length).toBe(analytics(s).drafts.approved);
  });
});

describe("hand-written text is never lost", () => {
  const mineText = { subject: "My own subject", body: "My own words." };
  it("survives changes to the facts, and blocks approval until checked", () => {
    let s = run(A.saveDraft(signedIn(), M, "Marcus Webb", mineText));
    s = run(A.setDue(s, ref(s), "2026-12-20"));
    expect(draft(s)).toMatchObject({ body: "My own words.", stale: true });
    expect(A.decideDraft(s, M, "Marcus Webb", "approved", draft(s).print).error).toMatch(/facts changed/);
    s = run(A.keepDraft(s, M, "Marcus Webb"));
    expect(draft(approve(s))).toMatchObject({ status: "approved", body: "My own words." });
  });
  it("stays visible when its owner loses every action", () => {
    let s = run(A.saveDraft(signedIn(), M, "Dev Raman", mineText));
    s = run(A.setOwner(s, ref(s, "Dev Raman"), "Ines Duarte"));
    expect(buildDrafts(s.meetings[M], s.settings).find((d) => d.owner === "Dev Raman")).toMatchObject({ body: "My own words.", blockers: expect.arrayContaining([expect.stringMatching(/No action/)]) });
  });
  it("follows the same quoted words through a re-read, and lists anything that cannot follow", () => {
    let s = run(A.saveDraft(signedIn(), M, "Marcus Webb", mineText));
    s = run(A.setDue(s, ref(s), "2026-12-20"));
    s = run(A.addItem(s, M, { line: 2, kind: "action", text: "Recount pallets", owner: "Marcus Webb", due: null }));
    const read = (t: string) => ({ transcript: t, from: A.itemsPrint(s.meetings[M]), ...readWithRules(t, "2026-12-01") });
    const t = s.meetings[M].transcript;
    const kept = run(A.applyReading(s, M, read("Priya Nair: A new opening line.\n" + t)));
    expect(kept.meetings[M].items.find((i) => i.due === "2026-12-20")?.humanDue).toBe(true);
    expect(kept.meetings[M].items.find((i) => i.text === "Recount pallets")?.evidence[0].line).toBe(3);
    expect(draft(kept).body).toBe("My own words.");
    const cut = read("Priya Nair: Nothing here.\nTom Okafor: Agreed.");
    const refused = A.applyReading(s, M, cut);
    expect(refused.error).toMatch(/Recount pallets/);
    expect(refused.s).toBe(s);
    const lost = A.mergeReading(s.meetings[M].items, cut.items, cut.transcript).lost;
    expect(draft(run(A.applyReading(s, M, cut, lost))).body).toBe("My own words.");
  });
  it("does not apply a reading when the meeting changed while it ran", () => {
    const s = signedIn();
    const r = { transcript: s.meetings[M].transcript, from: A.itemsPrint(s.meetings[M]), ...readWithRules(s.meetings[M].transcript, "2026-12-01") };
    expect(A.applyReading(run(A.setDone(s, ref(s), true)), M, r).error).toMatch(/changed while/);
  });
  it("keeps unfinished transcript edits and a half-typed new meeting", () => {
    let s = run(A.saveTranscriptEdit(signedIn(), M, "Priya Nair: edited"));
    s = run(A.saveCompose(s, { transcript: "Priya Nair: half typed" }));
    const back = parseState(JSON.stringify(s));
    expect(back.meetings[M].transcriptEdit).toBe("Priya Nair: edited");
    expect(back.compose.transcript).toBe("Priya Nair: half typed");
  });
  it("is carried over from the first version of the demo, without its approvals", () => {
    const old = JSON.stringify({ title: "Mine", meetingDate: "2026-11-30", transcript: "Ana Ruiz: I'll send the file by Friday.\nBo Li: Thanks.", isSample: false, engine: null,
      items: readWithRules("Ana Ruiz: I'll send the file by Friday.\nBo Li: Thanks.", "2026-11-30").items, drafts: { "Ana Ruiz": { status: "approved", approvedHash: "x", body: "Typed by me" } } });
    const s = ensureWorkspace(parseState(null), old);
    expect(s.meetings["m-carried"].title).toBe("Mine");
    expect(s.meetings["m-carried"].drafts["Ana Ruiz"]).toMatchObject({ status: "pending", body: "Typed by me" });
    expect(ensureWorkspace(parseState(null), JSON.stringify({ transcript: "Only typed so far", title: "t", meetingDate: "", items: null })).compose.transcript).toBe("Only typed so far");
    for (const junk of ["{", "null", "[]", '{"transcript":"x","items":[null,7]}']) expect(() => ensureWorkspace(parseState(null), junk)).not.toThrow();
  });
});

describe("undo reverts only its own change", () => {
  it("keeps later changes, including ones to the same meeting", () => {
    const before = signedIn();
    const after = run(A.setDone(before, ref(before), true));
    let later = run(A.setOwner(after, ref(after, "Dev Raman"), "Ines Duarte"));
    later = run(A.saveDraft(later, M, "Tom Okafor", { subject: "s", body: "typed after" }));
    later = run(A.toggleStar(later, "m-wk45"));
    const u = A.undoChange(later, before, after);
    expect(u.error).toBeUndefined();
    expect(u.s.meetings[M].items.find((i) => i.id === ref(before).i)?.done).toBeFalsy();
    expect(u.s.meetings[M].items.find((i) => i.text.startsWith("Draft the customer"))?.owner).toBe("Ines Duarte");
    expect(u.s.meetings[M].drafts["Tom Okafor"].body).toBe("typed after");
    expect(u.s.meetings["m-wk45"].starred).toBe(true);
  });
  it("keeps a newer value on the very field it would revert", () => {
    const before = signedIn();
    const after = run(A.setDue(before, ref(before), "2026-12-10"));
    const later = run(A.setDue(after, ref(after), "2026-12-11"));
    const u = A.undoChange(later, before, after);
    expect(mine(u.s).due).toBe("2026-12-11");
    expect(u.skipped).toBeGreaterThan(0);
  });
  it("does not undo an older change after the value went A→B→A", () => {
    const before = signedIn();
    const a = run(A.setOwner(before, ref(before), "Priya Nair"));
    const r = { m: M, i: ref(before).i };
    const b = run(A.setOwner(a, r, "Marcus Webb"));
    const c = run(A.setOwner(b, r, "Priya Nair"));
    const item = (s: State) => s.meetings[M].items.find((i) => i.id === r.i)!;
    const u = A.undoChange(c, before, a);
    expect(item(u.s)).toMatchObject({ owner: "Priya Nair", humanOwner: true });
    expect(u.skipped).toBeGreaterThan(0);
    // Newest first still unwinds all the way, also after a reload.
    const three = A.undoChange(parseState(JSON.stringify(c)), b, c).s;
    const two = A.undoChange(three, a, b).s;
    expect(item(A.undoChange(two, before, a).s).owner).toBe(item(before).owner);
  });
  it("brings back a deleted meeting without its approvals, and only for the same person", () => {
    const before = signedIn();
    const after = run(A.deleteMeeting(before, "m-wk47"));
    expect(A.undoChange(A.signIn(after, "u-marcus").s, before, after).error).toMatch(/same person/);
    const u = A.undoChange(after, before, after);
    expect(u.s.meetings["m-wk47"].drafts["Ines Duarte"].status).toBe("pending");
    expect(u.s.order).toContain("m-wk47");
  });
});

describe("approvals always need a fresh check", () => {
  const approved = () => approve(signedIn());
  it("covers hand-written drafts when the facts behind them change", () => {
    let s = run(A.saveDraft(signedIn(), M, "Marcus Webb", { subject: "s", body: "b" }));
    s = run(A.setDue(approve(s), ref(s), "2026-12-30"));
    expect(s.meetings[M].drafts["Marcus Webb"].status).toBe("pending");
  });
  it("is withdrawn by done then reopened", () => {
    let s = run(A.setDone(approved(), ref(signedIn()), true));
    s = run(A.setDone(s, ref(s), false));
    expect(draft(s).status).toBe("pending");
    expect(s.notices[0].title).toBe("Approval withdrawn");
  });
  it("is withdrawn by archive and does not come back on restore", () => {
    let s = run(A.setArchived(approved(), [M], true));
    expect(A.decideDraft(s, M, "Marcus Webb", "approved", draft(s).print).error).toMatch(/archived/);
    s = run(A.setArchived(s, [M], false));
    expect(draft(s).status).toBe("pending");
  });
  it("is not restored by undo", () => {
    const a = approved();
    const reopened = run(A.decideDraft(a, M, "Marcus Webb", "pending", draft(a).print));
    expect(draft(A.undoChange(reopened, a, reopened).s).status).toBe("pending");
    const archived = run(A.setArchived(a, [M], true));
    expect(draft(A.undoChange(archived, a, archived).s).status).toBe("pending");
  });
  it("refuses a decision about text that has since changed, and release of anything unapproved", () => {
    const s = signedIn();
    const seen = draft(s).print;
    const changed = run(A.setDue(s, ref(s), "2026-12-30"));
    expect(A.decideDraft(changed, M, "Marcus Webb", "approved", seen).error).toMatch(/changed since/);
    const a = approved();
    expect(A.releasable(a, M, "Marcus Webb", draft(a).print)).not.toBeNull();
    expect(A.releasable(run(A.setDone(a, ref(a), true)), M, "Marcus Webb", draft(a).print)).toBeNull();
    expect(A.releasable(A.signOut(a).s, M, "Marcus Webb", draft(a).print)).toBeNull();
  });
  it("enforces roles", () => {
    const member = signedIn("u-ines"), viewer = signedIn("u-tom"), manager = signedIn("u-marcus");
    expect(A.decideDraft(member, M, "Marcus Webb", "approved", draft(member).print).error).toMatch(/manager/);
    expect(A.setDone(viewer, ref(viewer), true).error).toMatch(/role/);
    expect(A.deleteMeeting(manager, M).error).toMatch(/admin/);
    expect(A.setRole(signedIn(), "u-priya", "member").error).toMatch(/at least one admin/);
    expect(A.removeMember(signedIn(), "u-priya").error).toMatch(/yourself/);
    expect(A.setOwner(A.signOut(member).s, ref(member), null).error).toBeTruthy();
  });
});

describe("damaged saved data never crashes a screen", () => {
  const everything = (s: State) => {
    analytics(s); draftQueue(s);
    filterRows(actionRows(s), { q: "a", owner: "", status: "", series: "", sort: "owner" });
    filterMeetings(s, { q: "a", series: "", show: "active", sort: "calls" });
    for (const m of Object.values(s.meetings)) { carriedOver(s, m); toCsv(m.items, m.title, m.date); toMarkdown(m.items, m.title, m.date); buildDrafts(m, s.settings); summaryOf(m); }
    A.voidStale(s);
  };
  it.each(["", "{", "null", "[]", "42", '"x"', "{}", '{"v":2}', '{"v":2,"members":{}}', '{"v":1}'])("reads %j", (raw) => {
    expect(() => everything(ensureWorkspace(parseState(raw), null))).not.toThrow();
  });
  it("copes with every value in the saved workspace being replaced by junk", () => {
    const small = run(A.saveDraft(signedIn(), M, "Marcus Webb", { subject: "s", body: "b" }));
    const slim: State = { ...small, meetings: { [M]: small.meetings[M], "m-wk47": small.meetings["m-wk47"] }, order: [M, "m-wk47"], audit: small.audit.slice(-3), apiKeys: [{ id: "k-1", name: "n", prefix: "p", createdAt: "2026-12-01T00:00:00Z" }], notices: [{ id: 1, at: "2026-12-01T00:00:00Z", title: "t", body: "b" }] };
    const paths: (string | number)[][] = [];
    const walk = (v: unknown, p: (string | number)[]) => {
      if (p.length) paths.push(p);
      if (Array.isArray(v)) v.slice(0, 3).forEach((x, i) => walk(x, [...p, i]));
      else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, [...p, k]));
    };
    walk(slim, []);
    const junk = [null, 7, "x", "", [], [null], {}, "__proto__", "constructor", "2026-99-99", undefined];
    for (const p of paths) for (const j of junk) {
      const copy = JSON.parse(JSON.stringify(slim));
      let t = copy;
      for (const k of p.slice(0, -1)) t = t[k];
      t[p[p.length - 1]] = j;
      try { everything(ensureWorkspace(parseState(JSON.stringify(copy)), null)); }
      catch (e) { throw new Error(`${p.join(".")} = ${JSON.stringify(j)}: ${e}`); }
    }
    expect(paths.length).toBeGreaterThan(150);
  });
  it("puts a damaged open question back to the person instead of calling it clear", () => {
    const s = JSON.parse(JSON.stringify(signedIn()));
    s.meetings[M].items.find((i: { text: string }) => i.text.startsWith("Check the penalty")).ambiguities = "gone";
    const back = parseState(JSON.stringify(s));
    expect(buildDraft(back.meetings[M], "Tom Okafor", back.settings).blockers.length).toBeGreaterThan(0);
  });
  it("uses its own storage key", () => expect(KEY).toBe("meetingactions:v2"));
});

describe("share links", () => {
  it("carry no transcript, quotes or addresses", () => {
    const s = seedState();
    const x = summaryOf(s.meetings[M]);
    expect(decodeShare(encodeShare(x)!)).toEqual(x);
    expect(JSON.stringify(x)).not.toMatch(/@|pallets behind|transcript/);
  });
  it.each(["", "!!!", "e30", "x".repeat(30_000), encodeShare({ v: 1, title: "t", date: "nope", sample: true, decisions: [], actions: [] })!])("reject junk", (raw) => expect(decodeShare(raw)).toBeNull());
});

describe("demo sign-up", () => {
  it("creates a local admin profile and refuses bad or repeated input", () => {
    const s = seedState();
    const r = A.signUp(s, { name: "Sam Lee", email: "sam@example.com" });
    expect(r.error).toBeUndefined();
    expect(r.s.members.find((m) => m.id === r.s.me)).toMatchObject({ name: "Sam Lee", role: "admin", status: "active" });
    expect(parseState(JSON.stringify(r.s)).me).toBe(r.s.me);
    expect(A.signUp(r.s, { name: "Sam", email: "SAM@example.com" }).error).toBeTruthy();
    expect(A.signUp(s, { name: " ", email: "a@b.co" }).error).toBeTruthy();
    expect(A.signUp(s, { name: "A", email: "nope" }).error).toBeTruthy();
  });
});
