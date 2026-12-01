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
};

export type EngineInfo = { mode: "rules" | "llm"; label: string; dropped?: number; note?: string };
export type AuditEvent = { at: string; type: string; detail: string };
export type DraftState = { status: "pending" | "approved" | "rejected"; subject?: string; body?: string; approvedHash?: string };

export type Workspace = {
  title: string;
  meetingDate: string;
  transcript: string;
  isSample: boolean;
  items: Item[] | null;
  drafts: Record<string, DraftState>;
  audit: AuditEvent[];
  engine: EngineInfo | null;
};

/** An ambiguity is open until a person has set that field. */
export function openAmbiguities(it: Item): Amb[] {
  return it.ambiguities.filter((a) => !(a.field === "owner" ? it.humanOwner : it.humanDue));
}
