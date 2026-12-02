import { describe, expect, it } from "vitest";
import { buildEml } from "../src/lib/email";
import { csvCell, mdEscape, toCsv, toIcs, toMarkdown } from "../src/lib/export";
import { extractFromText } from "../src/lib/extract";
import { SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from "../src/lib/sample";
import type { Item } from "../src/lib/types";

describe("csv injection", () => {
  it.each(["=SUM(A1)", "+1+1", "-2+3", "@cmd", "\t=1", "\r=1", "  =HYPERLINK(\"x\")", "＝1+1", "|calc", "%PATH%"])("neutralises %j", (v) => {
    expect(csvCell(v).replace(/^"/, "")).toMatch(/^'/);
  });
  it("quotes commas, quotes and newlines, and leaves plain text alone", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell("Send the deck")).toBe("Send the deck");
    expect(csvCell(null)).toBe("");
  });
  it("exports a whole malicious item safely", () => {
    const evil: Item = { id: "i1", kind: "action", text: "=cmd|' /C calc'!A0", owner: "@evil", due: null, ambiguities: [], evidence: [{ line: 1, quote: "+1" }], rule: "r" };
    const rows = toCsv([evil], "=title", SAMPLE_DATE).trim().split("\r\n")[1];
    expect(rows).toContain(",'=cmd|");
    expect(rows).toContain(",'@evil,");
    expect(rows).toContain(",'+1,");
    expect(rows).toContain(",'=title,");
  });
});
describe("markdown injection", () => {
  it("renders hostile text inert", () => {
    const s = mdEscape("<img src=x onerror=alert(1)> [click](javascript:alert(1)) https://evil.test www.evil.test **bold** `code` # head | cell\nnext");
    expect(s).not.toMatch(/<|>/);
    expect(s).not.toMatch(/(^|[^\\])\[/);
    expect(s).toContain("javascript\\:");
    expect(s).toContain("https\\:");
    expect(s).toContain("www\\.");
    expect(s).not.toContain("\n");
  });
  it("builds a document without raw HTML from a hostile title", () => {
    const { items } = extractFromText(SAMPLE_TRANSCRIPT, SAMPLE_DATE);
    const md = toMarkdown(items, "<script>alert(1)</script>", SAMPLE_DATE);
    expect(md).not.toContain("<script>");
    expect(md).toContain("# &lt;script&gt;");
    expect(md).toContain("## Actions");
  });
});
describe("unsent email files", () => {
  it("cannot be header-injected and are marked unsent", () => {
    const eml = buildEml({ to: "a@b.test\r\nBcc: x@y.test", subject: "Hi\r\nBcc: z@y.test", body: "Line1\nLine2" });
    const head = eml.split("\r\n\r\n")[0];
    expect(head.split("\r\n").filter((l) => /^bcc:/i.test(l))).toHaveLength(0);
    expect(head).toContain("X-Unsent: 1");
    expect(head).toContain("Subject: Hi Bcc: z@y.test");
  });
});
describe("calendar export", () => {
  it("keeps hostile text inside its own field and folds long lines", () => {
    const ics = toIcs([{ id: "i-1", text: "x\r\nATTENDEE:mailto:a@b.test; " + "long ".repeat(40), owner: "A, B", due: "2026-12-31", meeting: "m" }], "2026-12-02T09:00:00.000Z");
    expect(ics.split("\r\n").filter((l) => l.startsWith("ATTENDEE"))).toHaveLength(0);
    expect(ics).toContain("DTEND;VALUE=DATE:20270101");
    expect(ics).toContain("DTSTAMP:20261202T090000Z");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});
