"use client";
import { Button, Note, Skeleton } from "@/components/kit/ui";
import type { useReader } from "./use-reader";

export function ReaderStatus({ r, onRetry, onRules }: { r: ReturnType<typeof useReader>; onRetry: () => void; onRules: () => void }) {
  if (r.busy) return (
    <div className="mt-3 space-y-2 rounded-lg border border-border p-3">
      <p role="status" className="text-sm">{r.usingAi ? "Reading with your AI model" : "Reading the transcript"}{r.chars ? <span aria-hidden className="font-mono text-xs text-muted-foreground"> · {r.chars} characters received</span> : null}</p>
      <Skeleton /><Skeleton className="w-2/3" />
      <Button variant="outline" onClick={r.cancel}>Cancel</Button>
    </div>
  );
  if (!r.error) return null;
  return (
    <div role="alert" className="mt-3"><Note tone="amber">{r.error}
      {r.failedAi && <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={onRetry}>Retry</Button><Button variant="ghost" onClick={onRules}>Use the rule-based reader</Button></div>}
    </Note></div>
  );
}
