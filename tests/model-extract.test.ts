import { describe, expect, it } from "vitest";
import { itemsFromModelJson } from "../src/lib/model-extract";
import { parseTranscript } from "../src/lib/transcript";

const p = parseTranscript("Ann Lee: I'll send the deck by Friday.\nBob Ray: Someone should call the vendor soon.\nAnn Lee: We decided to pause the launch.");
describe("model output is checked, not trusted", () => {
  const r = itemsFromModelJson(
    {
      items: [
        { kind: "action", text: "Send the deck", owner: "Ann", due_phrase: "by Friday", evidence: [{ line: 1, quote: "send the deck by Friday" }] },
        { kind: "action", text: "Call the vendor", owner: "Zed Quill", due_phrase: "soon", evidence: [{ line: 2, quote: "call the vendor soon" }] },
        { kind: "decision", text: "Pause the launch", evidence: [{ line: 3, quote: "pause the launch" }] },
        { kind: "action", text: "Invented task", owner: "Ann Lee", due_phrase: "tomorrow", evidence: [{ line: 3, quote: "ship the moon" }] },
        { kind: "action", text: "Bad line", owner: "Ann Lee", evidence: [{ line: 99, quote: "x" }] },
      ],
    },
    p,
    "2026-12-01",
  );
  it("keeps verified items and drops invented ones", () => {
    expect(r.items.map((i) => i.text)).toEqual(["Send the deck", "Call the vendor", "Pause the launch"]);
    expect(r.dropped).toBe(2);
  });
  it("maps owners to participants, computes dates itself, flags the rest", () => {
    expect(r.items[0]).toMatchObject({ owner: "Ann Lee", due: "2026-12-04" });
    expect(r.items[1].owner).toBeNull();
    expect(r.items[1].ambiguities.map((a) => a.code)).toEqual(["owner-unnamed", "due-vague"]);
  });
  it("ignores a date phrase that is not in the cited line", () => {
    const x = itemsFromModelJson({ items: [{ kind: "action", text: "t", owner: "Ann Lee", due_phrase: "tomorrow", evidence: [{ line: 1, quote: "send the deck" }] }] }, p, "2026-12-01");
    expect(x.items[0].due).toBeNull();
  });
});
