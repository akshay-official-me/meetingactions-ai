"use client";
import { useSyncExternalStore } from "react";
import { buildDrafts } from "./email";
import { SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from "./sample";
import type { AuditEvent, DraftState, EngineInfo, Item, Workspace } from "./types";

const KEY = "meetingactions.workspace.v1";
export const todayIso = () => new Date().toISOString().slice(0, 10);
const EMPTY: Workspace = { title: "", meetingDate: SAMPLE_DATE, transcript: "", isSample: false, items: null, drafts: {}, audit: [], engine: null };

let state: Workspace = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load(): Workspace {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Workspace;
      if (j && typeof j === "object" && typeof j.transcript === "string") return { ...EMPTY, ...j };
    }
  } catch { /* private mode or corrupt: start empty */ }
  return { ...EMPTY, meetingDate: todayIso() };
}
function set(next: Workspace) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  subs.forEach((f) => f());
}
const snapshot = () => { if (!loaded) { loaded = true; state = load(); } return state; };

export function useWorkspace(): Workspace {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, snapshot, () => EMPTY);
}

const ev = (type: string, detail: string): AuditEvent => ({ at: new Date().toISOString(), type, detail });
const log = (w: Workspace, ...e: AuditEvent[]): AuditEvent[] => [...w.audit, ...e].slice(-500);

export const actions = {
  setMeta(p: Partial<Pick<Workspace, "title" | "meetingDate" | "transcript">>) {
    snapshot();
    set({ ...state, ...p, isSample: p.transcript !== undefined ? false : state.isSample });
  },
  loadSample() {
    snapshot();
    set({ ...EMPTY, title: SAMPLE_TITLE, meetingDate: SAMPLE_DATE, transcript: SAMPLE_TRANSCRIPT, isSample: true, audit: log(state, ev("sample", "Loaded the fictional Calder & Finch sample meeting")) });
  },
  setResult(items: Item[], engine: EngineInfo) {
    snapshot();
    set({ ...state, items, engine, drafts: {}, audit: log(state, ev("extract", `${engine.label}: ${items.filter((i) => i.kind === "action").length} actions, ${items.filter((i) => i.kind === "decision").length} decisions${engine.dropped ? `, ${engine.dropped} dropped (evidence not found in transcript)` : ""}`)) });
  },
  setOwner(id: string, owner: string | null) {
    snapshot();
    const it = state.items?.find((i) => i.id === id);
    if (!it) return;
    set({ ...state, items: state.items!.map((i) => (i.id === id ? { ...i, owner, humanOwner: true } : i)), audit: log(state, ev("owner", `${it.text}: owner set to ${owner ?? "nobody"} by a person`)) });
  },
  setDue(id: string, due: string | null) {
    snapshot();
    const it = state.items?.find((i) => i.id === id);
    if (!it) return;
    set({ ...state, items: state.items!.map((i) => (i.id === id ? { ...i, due, dueNote: undefined, humanDue: true } : i)), audit: log(state, ev("due", `${it.text}: ${due ? `due date set to ${due}` : "marked as no due date"} by a person`)) });
  },
  setDraft(owner: string, p: Partial<DraftState>, auditText: string, type: string) {
    snapshot();
    set({ ...state, drafts: { ...state.drafts, [owner]: { ...state.drafts[owner], ...p } as DraftState }, audit: log(state, ev(type, auditText)) });
  },
  note(type: string, detail: string) {
    snapshot();
    set({ ...state, audit: log(state, ev(type, detail)) });
  },
  clearResult() {
    snapshot();
    set({ ...state, items: null, drafts: {}, engine: null, audit: log(state, ev("reset", "Cleared the extracted results")) });
  },
  wipe() {
    set({ ...EMPTY, meetingDate: todayIso() });
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  },
};

export function useDrafts(w: Workspace) {
  return w.items ? buildDrafts(w.items, w.drafts, w.title || "the meeting", w.meetingDate, w.isSample) : [];
}
