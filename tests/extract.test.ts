import { describe, expect, it } from "vitest";
import { extractFromText, verifyItems } from "../src/lib/extract";
import { SAMPLE_DATE, SAMPLE_TRANSCRIPT } from "../src/lib/sample";
import { parseTranscript } from "../src/lib/transcript";
import { openAmbiguities } from "../src/lib/types";

const run = (t: string) => extractFromText(t, SAMPLE_DATE);
describe("transcript parsing", () => {
  it("handles bracket, paren and plain formats and continuation lines", () => {
    const p = parseTranscript("[00:01] Ann Lee: Hello there.\nBob Ray (00:09): Hi.\nCara: Plain.\nstray continuation\n\n");
    expect(p.speakers).toEqual(["Ann Lee", "Bob Ray", "Cara"]);
    expect(p.lines.map((l) => [l.n, l.time, l.speaker])).toEqual([[1, "00:01", "Ann Lee"], [2, "00:09", "Bob Ray"], [3, undefined, "Cara"], [4, undefined, undefined]]);
  });
});
describe("rule extraction on the sample meeting", () => {
  const { parsed, items } = run(SAMPLE_TRANSCRIPT);
  const find = (s: string) => items.find((i) => i.text.toLowerCase().includes(s.toLowerCase()))!;
  it("finds 10 actions and 3 decisions", () => {
    expect(items.filter((i) => i.kind === "action")).toHaveLength(10);
    expect(items.filter((i) => i.kind === "decision")).toHaveLength(3);
  });
  it("assigns clear owners and dates, with the date phrase removed from the task", () => {
    expect(find("agency request")).toMatchObject({ owner: "Marcus Webb", due: "2026-12-03", text: "Send the agency request to Tom" });
    expect(find("revised SLA")).toMatchObject({ owner: "Ines Duarte", due: "2026-12-04", text: "Send the revised SLA draft back to Northline" });
    expect(find("patch timeline")).toMatchObject({ owner: "Hannah Lindqvist", due: "2026-12-02" });
    expect(find("backlog count")).toMatchObject({ owner: "Marcus Webb", due: "2026-12-18" });
  });
  it("uses the accepting reply as evidence and owner", () => {
    const it = find("penalty clause wording");
    expect(it.owner).toBe("Tom Okafor");
    expect(it.evidence.map((e) => e.line)).toEqual([11, 12]);
    expect(it.ambiguities.map((a) => a.code)).toEqual(["due-vague"]);
  });
  it("flags unnamed owners, unanswered requests and missing dates instead of guessing", () => {
    expect(find("night shift")).toMatchObject({ owner: null });
    expect(find("night shift").ambiguities.map((a) => a.code)).toEqual(["owner-unnamed", "due-missing"]);
    expect(find("cover the customer call")).toMatchObject({ owner: null });
    expect(find("cover the customer call").ambiguities[0].code).toBe("owner-unconfirmed");
    expect(find("freeze")).toMatchObject({ owner: null, due: null });
    expect(items.filter((i) => openAmbiguities(i).length).length).toBe(5);
  });
  it("ties every item to real transcript lines containing the quote", () => {
    expect(verifyItems(items, parsed.lines).dropped).toBe(0);
    for (const i of items) expect(i.evidence.length).toBeGreaterThan(0);
  });
  it("does not turn chatter into actions", () => {
    const t = run("Ann: I think it went well.\nBob: I can see that.\nAnn: We could talk about it later?").items;
    expect(t).toHaveLength(0);
  });
});
describe("verifyItems", () => {
  it("drops items whose quote is not in the cited line", () => {
    const p = parseTranscript("Ann: I'll send the deck on Friday.");
    const base = { id: "x", kind: "action" as const, text: "t", owner: null, due: null, ambiguities: [], rule: "r" };
    const r = verifyItems([{ ...base, evidence: [{ line: 1, quote: "send the deck" }] }, { ...base, evidence: [{ line: 1, quote: "wire the money" }] }, { ...base, evidence: [{ line: 9, quote: "send" }] }], p.lines);
    expect(r.kept).toHaveLength(1);
    expect(r.dropped).toBe(2);
  });
});
