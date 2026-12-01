import { describe, expect, it } from "vitest";
import { formatDate, isIso, resolveDue } from "../src/lib/dates";

const TUE = "2026-12-01"; // Tuesday
const due = (t: string, base = TUE) => resolveDue(t, base);
describe("resolveDue", () => {
  it("reads weekdays after the meeting, and 'next' as the following calendar week", () => {
    expect(due("by Thursday")).toMatchObject({ kind: "date", iso: "2026-12-03" });
    expect(due("on Tuesday")).toMatchObject({ iso: "2026-12-08" });
    expect(due("by next Friday")).toMatchObject({ iso: "2026-12-11" });
    expect(due("by Monday")).toMatchObject({ iso: "2026-12-07" });
  });
  it("reads tomorrow, EOD, end of week, in N days, end of month", () => {
    expect(due("tomorrow")).toMatchObject({ iso: "2026-12-02" });
    expect(due("by EOD")).toMatchObject({ iso: TUE });
    expect(due("by end of week")).toMatchObject({ iso: "2026-12-04" });
    expect(due("in 3 days")).toMatchObject({ iso: "2026-12-04" });
    expect(due("by end of the month")).toMatchObject({ iso: "2026-12-31" });
  });
  it("reads calendar dates, rolling into next year when already past", () => {
    expect(due("on Friday 4 December")).toMatchObject({ iso: "2026-12-04", phrase: "Friday 4 December" });
    expect(due("by Dec 18th")).toMatchObject({ iso: "2026-12-18" });
    expect(due("before the 14th")).toMatchObject({ iso: "2026-12-14" });
    expect(due("by 5 January")).toMatchObject({ iso: "2027-01-05" });
    expect(due("by 2026-12-09")).toMatchObject({ iso: "2026-12-09" });
  });
  it("never guesses vague wording", () => {
    for (const t of ["next week", "soon", "ASAP", "when you can", "at some point"]) expect(due(t).kind).toBe("vague");
    expect(due("we should talk about this").kind).toBe("none");
  });
  it("validates ISO and formats", () => {
    expect(isIso("2026-02-30")).toBe(false);
    expect(isIso("2026-12-04")).toBe(true);
    expect(formatDate("2026-12-04")).toBe("Fri 4 Dec 2026");
  });
});
