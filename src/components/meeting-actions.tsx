"use client";
import { useState } from "react";
import { useWorkspace } from "@/lib/workspace";
import { Hero } from "./hero";
import { Intake, SampleButton, useRunExtraction } from "./intake";
import { Results } from "./results";

export function MeetingActions() {
  const w = useWorkspace();
  const ctl = useRunExtraction();
  const [editing, setEditing] = useState(false);
  const showResults = !!w.items && !editing;
  return (
    <div className="space-y-10">
      {!showResults && (
        <Hero>
          <SampleButton ctl={ctl} onRun={() => setEditing(false)} />
          <a href="#intake" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold underline decoration-marker decoration-2 underline-offset-4 hover:bg-muted">Or paste your own</a>
        </Hero>
      )}
      {showResults ? <Results w={w} onEdit={() => setEditing(true)} /> : <Intake w={w} ctl={ctl} onDone={() => setEditing(false)} />}
    </div>
  );
}
