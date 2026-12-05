"use client";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { SiteShell } from "@/components/kit/site-shell";
import { Avatar } from "@/components/app/parts";
import { Button, Chip, Empty, linkCls, Skeleton } from "@/components/kit/ui";
import { formatDate } from "@/lib/dates";
import { decodeShare } from "@/lib/share";

const subscribe = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
export default function SharePage() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  const x = useMemo(() => (hash ? decodeShare(hash.replace(/^#d=/, "")) : null), [hash]);
  return (
    <SiteShell name="MeetingActions AI" tagline="Shared read-only summary" repo="https://github.com/akshay-official-me/meetingactions-ai">
      <div className="mx-auto max-w-3xl">
        {hash === null ? <Skeleton className="h-64" /> : !x ? <Empty title="This link cannot be read" body="It may be incomplete or changed. Ask the sender for a new one." action={<Link href="/" className={linkCls}>About MeetingActions</Link>} /> : (
          <>
            <p className="kicker">Read-only snapshot{x.sample ? " · sample data from a fictional company" : ""}</p>
            <h1 className="mt-2 break-words text-4xl sm:text-5xl">{x.title}</h1>
            <p className="mt-1 text-muted-foreground">{formatDate(x.date)}</p>
            <p className="mt-2 text-xs text-muted-foreground">Anyone can make a link like this, so check it against the sender before relying on it.</p>
            <Button variant="outline" className="no-print mt-3" onClick={() => window.print()}>Print or PDF</Button>
            <h2 className="mb-2 mt-6 text-2xl">Actions</h2>
            {x.actions.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : <ul className="sheet divide-y divide-border">{x.actions.map(([text, owner, due, state], i) => <li key={i} className="flex gap-3 p-4"><Avatar name={owner || null} size={32} /><div className="min-w-0"><p className="break-words font-display text-lg font-semibold leading-snug">{text}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Chip tone={state === "done" ? "ok" : state === "needs a call" ? "amber" : "plain"}>{state}</Chip>{owner || "No owner"} · {due ? formatDate(due) : "No date"}</p></div></li>)}</ul>}
            <h2 className="mb-2 mt-6 text-2xl">Decisions</h2>
            {x.decisions.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : <ul className="list-disc space-y-1.5 break-words pl-5 font-record text-lg marker:text-marker">{x.decisions.map((d, i) => <li key={i}>{d}</li>)}</ul>}
          </>
        )}
      </div>
    </SiteShell>
  );
}
