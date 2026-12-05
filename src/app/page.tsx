"use client";
import Link from "next/link";
import { Exhibit } from "@/components/exhibit";
import { Icon, IconCheck, IconLock } from "@/components/kit/icons";
import { SiteShell } from "@/components/kit/site-shell";
import { btnPrimary } from "@/components/kit/ui";
import { cn } from "@/lib/cn";

const VAGUE = [
  { quote: "Someone should ask the night shift who is willing to work Christmas Eve.", who: "Marcus Webb", note: "Owner unclear", why: "“Someone” names nobody, so no name is filled in." },
  { quote: "Yes, I can do that, but legal won't reply before next week.", who: "Tom Okafor", note: "Date unclear", why: "“Next week” is not a day. It waits for you to pick one." },
  { quote: "Can you cover the Monday customer call? I'm out that day.", who: "Priya Nair", note: "Owner unclear", why: "A request to “you” that nobody accepted stays unassigned." },
];
const GATE = [
  { t: "One draft per owner", d: "Built only from actions that carry their name.", state: "done" },
  { t: "Blocked while vague", d: "A draft with an unreadable date cannot be approved.", state: "wait" },
  { t: "A manager says yes", d: "Any later change to the text or the facts withdraws it.", state: "done" },
  { t: "You send it", d: "Copy the text or save an .eml file. This app sends nothing.", state: "lock" },
];
const INDEX = [
  { icon: "meetings", t: "Library", d: "Find any meeting by what was said in it. A series carries unfinished actions forward.", href: "/signin/" },
  { icon: "actions", t: "Ledger", d: "Every action across meetings, grouped by what is late or undecided. CSV and calendar export." },
  { icon: "share", t: "Read-only links", d: "Pass on decisions and actions without the transcript or anyone's address." },
  { icon: "chart", t: "Follow-through", d: "What got done, what is overdue and what your meetings tend to leave vague." },
  { icon: "team", t: "Roles and a log", d: "Demo roles decide who may edit and who may approve. Every change is written down." },
];

export default function Landing() {
  return (
    <SiteShell name="MeetingActions AI" tagline="Transcript in, accountable actions out" repo="https://github.com/akshay-official-me/meetingactions-ai">
      <section aria-labelledby="hero-h" className="pt-2 sm:pt-8">
        <h1 id="hero-h" className="rise max-w-[16ch] text-[2.75rem] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-7xl lg:text-[5.5rem]">
          Every action item, tied to <span className="mk">the line that said it.</span>
        </h1>
        <div className="rise mt-6 flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8" style={{ animationDelay: "90ms" }}>
          <p className="max-w-xl font-record text-lg leading-snug sm:text-xl">Paste a meeting transcript and read it back as a marked-up record: who owes what, by when, and the exact sentence behind each. What the room left vague is <em>asked</em>, never guessed.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/signin/" className={cn(btnPrimary, "!min-h-14 !px-7 !text-base")}>Open the demo workspace<Icon name="chevron" size={14} /></Link>
            <p className="w-full text-xs text-muted-foreground">No card or AI key needed. Your text stays in this browser.</p>
          </div>
        </div>
      </section>
      <section aria-label="Try the reader" className="rise pt-8" style={{ animationDelay: "180ms" }}><Exhibit /></section>

      <section aria-labelledby="vague-h" className="mt-24">
        <h2 id="vague-h" className="max-w-2xl text-3xl sm:text-5xl sm:leading-[1.02]">Meetings are vague. The record says so.</h2>
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {VAGUE.map((v) => (
            <li key={v.quote} className="grid gap-3 py-6 lg:grid-cols-[minmax(0,1fr)_4rem_19rem] lg:items-center">
              <blockquote className="font-record text-2xl leading-snug sm:text-3xl"><span className="mk">&ldquo;{v.quote}&rdquo;</span><footer className="mt-1 font-sans text-xs text-muted-foreground">{v.who}, sample meeting</footer></blockquote>
              <svg aria-hidden viewBox="0 0 64 20" className="hidden h-5 w-16 lg:block"><path d="M0 10C22 2 40 18 62 10M55 4l8 6-8 6" fill="none" stroke="var(--amber)" strokeWidth="1.5" strokeDasharray="5 4" strokeLinecap="round" /></svg>
              <p className="text-sm"><b className="block font-display text-xl text-amber">{v.note}</b><span className="text-muted-foreground">{v.why}</span></p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="gate-h" className="mt-24">
        <h2 id="gate-h" className="text-3xl sm:text-5xl">Nothing leaves without a yes.</h2>
        <ol className="mt-10 grid gap-y-8 md:grid-cols-4">
          {GATE.map((g, i) => (
            <li key={g.t} className="relative pl-14 md:pl-0 md:pr-6 md:pt-16">
              {i < GATE.length - 1 && <span aria-hidden className="absolute -bottom-8 left-[1.2rem] top-11 border-l-2 border-dashed border-marker/60 md:bottom-auto md:left-11 md:right-0 md:top-[1.2rem] md:border-l-0 md:border-t-2" />}
              <span aria-hidden className={cn("absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border-2", g.state === "wait" ? "border-dashed border-amber text-amber" : g.state === "lock" ? "border-foreground bg-foreground text-background" : "border-marker bg-marker/15")}>{g.state === "lock" ? <IconLock /> : g.state === "wait" ? "?" : <IconCheck />}</span>
              <h3 className="text-xl">{g.t}</h3><p className="mt-1 text-sm text-muted-foreground">{g.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="in-h" className="mt-24 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <h2 id="in-h" className="text-3xl sm:text-4xl">Also at the desk</h2>
        <dl className="border-t border-foreground">
          {INDEX.map((x) => <div key={x.t} className="grid gap-1 border-b border-border py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-baseline sm:gap-6"><dt className="flex items-center gap-3 font-display text-2xl font-semibold"><Icon name={x.icon} className="self-center text-signal" />{x.t}</dt><dd className="text-sm text-muted-foreground">{x.d}</dd></div>)}
        </dl>
      </section>

      <section aria-labelledby="honest-h" className="mt-24 rounded-3xl bg-foreground p-6 text-background sm:p-12">
        <h2 id="honest-h" className="text-3xl sm:text-4xl">What this demo is not</h2>
        <p className="mt-3 max-w-2xl font-record text-lg leading-snug">There is no server, no real sign-in and no connection to your calendar, chat or mail. It does not record meetings. The rule-based reader is not an AI model and will miss wording it does not know.</p>
        <Link href="/signin/" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-marker px-6 text-sm font-bold text-[#14040b] hover:opacity-90">Try it with the sample meetings</Link>
      </section>
    </SiteShell>
  );
}
