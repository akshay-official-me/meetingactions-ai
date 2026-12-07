// The fictional sample meeting, read live by the same rule-based reader the workspace uses.
import { extractRules } from "@/lib/extract";
import { SAMPLE_DATE, SAMPLE_TRANSCRIPT } from "@/lib/sample";
import { parseTranscript } from "@/lib/transcript";
import { openAmbiguities, type Item } from "@/lib/types";

export const PARSED = parseTranscript(SAMPLE_TRANSCRIPT);
export const READ = extractRules(PARSED, SAMPLE_DATE);
export const PEOPLE = PARSED.speakers;
/** Days "next week", counted from the sample meeting on Tuesday 1 December. */
export const DAYS = ["2026-12-08", "2026-12-09", "2026-12-11"];

export const first = (name: string) => name.split(" ")[0];
export const clock = (n: number) => PARSED.lines[n - 1]?.time?.replace(/^00:/, "") ?? "";
export const asks = (it: Item, field: "owner" | "due") => it.kind === "action" && openAmbiguities(it).some((a) => a.field === field);
export const lastLine = (it: Item) => Math.max(...it.evidence.map((e) => e.line));

export type Picks = { owner: (id: string, name: string | null) => void; due: (id: string, iso: string) => void };
