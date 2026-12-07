"use client";
import Link from "next/link";
import { useState } from "react";
import { IconRepo, Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { btnPrimary } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import type { Item } from "@/lib/types";
import { READ, type Picks } from "./demo";
import { Letters } from "./letters";
import { Stage } from "./stage";
import { Table } from "./table";

const REPO = "https://github.com/akshay-official-me/meetingactions-ai";
const AGENDA = [["talk", "While they talk"], ["leave", "As they leave"], ["morning", "The next morning"], ["aob", "Any other business"]];
const OTHER = [
  ["Library", "Find any meeting by what was said in it. A series carries unfinished actions forward."],
  ["Ledger", "Every action across meetings, grouped by what is late or undecided, with CSV and calendar export."],
  ["Read-only links", "Pass on decisions and actions without the transcript or anyone's address."],
  ["Follow-through", "What got done, what is overdue and what your meetings tend to leave vague."],
  ["Roles and a log", "Demo roles decide who may edit and who may approve. Every change is written down."],
];
const NOT = ["Recording or joining your meetings", "Sending email for you", "Connecting to your calendar or chat", "A server or a real sign-in", "An AI model: the reader follows fixed rules and will miss wording it does not know"];

/** Each part of the page is an item on a meeting agenda. */
function AgendaItem({ id, n, when, title, lead }: { id: string; n: number; when: string; title: string; lead: string }) {
  return (
    <header className="mb-8 text-center sm:mb-12">
      <p aria-hidden className="flex items-center gap-3 font-mono text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /><span className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground font-semibold text-foreground">{n}</span>{when}<span className="h-px flex-1 bg-border" /></p>
      <h2 id={`${id}-h`} className="mt-5 text-3xl sm:text-5xl sm:leading-[1.05]">{title}</h2>
      <p className="mx-auto mt-3 max-w-xl font-record text-lg leading-snug text-muted-foreground">{lead}</p>
    </header>
  );
}

export function LandingPage() {
  const [items, setItems] = useState<Item[]>(READ);
  const patch = (id: string, f: (i: Item) => Item) => setItems((all) => all.map((i) => (i.id === id ? f(i) : i)));
  const picks: Picks = {
    owner: (id, name) => patch(id, (i) => (name ? { ...i, owner: name, humanOwner: true } : { ...READ.find((r) => r.id === id)!, due: i.due, humanDue: i.humanDue })),
    due: (id, iso) => patch(id, (i) => ({ ...i, due: iso, humanDue: true })),
  };
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[78rem] items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <p className="flex min-w-0 items-center gap-2.5 font-display text-lg font-bold tracking-tight"><Logo />MeetingActions</p>
          <nav aria-label="Agenda" className="hidden lg:block">
            <ol className="flex">{AGENDA.map(([id, t], i) => <li key={id}><a href={`#${id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"><span className="font-mono text-[11px]">{i + 1}</span>{t}</a></li>)}</ol>
          </nav>
          <div className="flex items-center gap-1">
            <a href={REPO} aria-label="GitHub repository" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2.5 text-sm font-medium hover:bg-muted"><IconRepo /><span className="hidden sm:inline">Source</span></a>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[78rem] flex-1 overflow-x-clip px-4 pb-20 sm:px-6">
        <section id="talk" aria-labelledby="hero-h" className="scroll-mt-16 pt-8 sm:pt-10">
          <div className="text-center">
            <p className="kicker">Tuesday 1 December · Weekly ops sync · a fictional company</p>
            <h1 id="hero-h" className="rise mt-3 text-[2.6rem] font-extrabold leading-[1] tracking-[-0.035em] sm:text-[3.6rem]">Nine minutes of talk. Who is doing what?</h1>
            <p className="mx-auto mt-3 max-w-2xl font-record text-lg leading-snug">MeetingActions turns a transcript into minutes: every action with its owner, its date and the sentence that created it. What the room left vague is asked, never guessed.</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <Link href="/signin/" className={cn(btnPrimary, "!min-h-12 !px-7 !text-base")}>Open the demo workspace</Link>
              <p className="text-xs text-muted-foreground">No card or AI key needed. Your text stays in this browser.</p>
            </div>
          </div>
          <div className="rise mt-8" style={{ animationDelay: "120ms" }}><Stage items={items} picks={picks} /></div>
        </section>

        <section id="leave" aria-labelledby="leave-h" className="scroll-mt-16 pt-20 sm:pt-28">
          <AgendaItem id="leave" n={2} when="09:03, chairs push back" title="Who left the room with what" lead="Pick a chair. Work that was talked about but never claimed stays on the empty one until a person gives it a name." />
          <Table items={items} picks={picks} />
        </section>

        <section id="morning" aria-labelledby="morning-h" className="scroll-mt-16 pt-20 sm:pt-28">
          <AgendaItem id="morning" n={3} when="Wednesday, 08:30" title="The follow-ups are written. None is sent." lead="One draft for each person, built only from the actions carrying their name. A vague date holds it back, and a person has to say yes." />
          <Letters items={items} picks={picks} />
        </section>

        <section id="aob" aria-labelledby="aob-h" className="scroll-mt-16 pt-20 sm:pt-28">
          <AgendaItem id="aob" n={4} when="Before we close" title="Any other business" lead="The rest of the workspace, and what this demo deliberately leaves out." />
          <div className="mx-auto grid max-w-4xl gap-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <ol className="border-t border-foreground">
              {OTHER.map(([t, d], i) => <li key={t} className="grid grid-cols-[2.5rem_minmax(0,1fr)] border-b border-border py-3.5"><span aria-hidden className="pt-1 font-mono text-xs text-muted-foreground">4.{i + 1}</span><div><h3 className="text-xl">{t}</h3><p className="mt-0.5 text-sm text-muted-foreground">{d}</p></div></li>)}
            </ol>
            <div className="sheet self-start p-5">
              <h3 className="text-xl">Not on the agenda</h3>
              <ul className="mt-3 space-y-3">{NOT.map((x) => <li key={x} className="font-record text-lg leading-snug text-muted-foreground"><s className="decoration-marker/80 decoration-1">{x}</s></li>)}</ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="end-h" className="mt-24 border-y-2 border-foreground py-12 text-center">
          <h2 id="end-h" className="text-4xl sm:text-6xl">Meeting adjourned.</h2>
          <p className="mt-3 font-record text-lg text-muted-foreground">Bring your own transcript, or start with the sample meetings.</p>
          <Link href="/signin/" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-marker px-7 text-base font-bold text-[#14040b] hover:opacity-90">Take your own minutes</Link>
        </section>
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">
        Built by Akshay Kumar, available for freelance AI and full-stack projects. Open-source (MIT) portfolio demo. The sample company and meeting are fictional.
      </footer>
    </>
  );
}
