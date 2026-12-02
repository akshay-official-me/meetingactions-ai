export type Evidence = { line: number; quote: string };
export type Amb = { field: "owner" | "due"; code: string; reason: string };
export type Item = {
  id: string;
  kind: "action" | "decision";
  text: string;
  /** Participant name, or null when the transcript does not say. Never guessed. */
  owner: string | null;
  /** ISO date or null. */
  due: string | null;
  /** The phrase the date was read from, e.g. "by Friday". */
  dueText?: string;
  dueNote?: string;
  ambiguities: Amb[];
  evidence: Evidence[];
  /** Plain-words reason this item was extracted (which pattern or which model). */
  rule: string;
  /** Set when a person chose the value, which closes the matching ambiguity. */
  humanOwner?: boolean;
  humanDue?: boolean;
  /** Set when a person rewrote the task wording. */
  humanText?: boolean;
  /** Added by a person from a transcript line. */
  manual?: boolean;
  done?: boolean;
  doneAt?: string;
  /** Stamp of the last change a person made to each field, so undo can tell A→B→A from "untouched". */
  textRev?: number;
  ownerRev?: number;
  dueRev?: number;
  doneRev?: number;
};

export type EngineInfo = { mode: "rules" | "llm"; label: string; dropped?: number; note?: string };

export type DraftState = {
  status: "pending" | "approved" | "rejected";
  /** Hand-written text. Never removed without the person agreeing. */
  subject?: string;
  body?: string;
  /** Fingerprint of the meeting facts the hand-written text was written (or last confirmed) against. */
  basis?: string;
  /** Fingerprint of exactly what was approved. */
  approvedPrint?: string;
  approvedBy?: string;
  approvedAt?: string;
};

export type Meeting = {
  id: string;
  title: string;
  series: string;
  date: string;
  transcript: string;
  /** Unsaved transcript edits, kept until they are re-read or discarded. */
  transcriptEdit?: string;
  isSample: boolean;
  items: Item[];
  engine: EngineInfo;
  drafts: Record<string, DraftState>;
  archived: boolean;
  starred: boolean;
  createdAt: string;
};

/** An ambiguity is open until a person has set that field. */
export function openAmbiguities(it: Item): Amb[] {
  return it.ambiguities.filter((a) => !(a.field === "owner" ? it.humanOwner : it.humanDue));
}
