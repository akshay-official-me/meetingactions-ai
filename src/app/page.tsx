"use client";
import Link from "next/link";
import { Hero } from "@/components/hero";
import { Icon } from "@/components/kit/icons";
import { SiteShell } from "@/components/kit/site-shell";

const cta = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold";
const STEPS = [
  { t: "Paste the transcript", d: "One line per turn. A rule-based reader works with no key; bring your own AI key if you want a model to read it." },
  { t: "Make the calls", d: "Vague owners and dates are flagged, not guessed. Every item links to the line that said it." },
  { t: "Approve the follow-ups", d: "One draft per owner. A manager approves, then you copy it into your own mail app." },
];
const FEATURES = [
  { icon: "meetings", t: "A searchable library", d: "Find any meeting by what was said. Series carry unfinished actions forward." },
  { icon: "actions", t: "One tracker", d: "Filter, assign and close actions across meetings. Export CSV or calendar files." },
  { icon: "approve", t: "Approvals that expire", d: "Change the facts or the text and the approval is withdrawn." },
  { icon: "share", t: "Read-only links", d: "Share decisions and actions without the transcript." },
  { icon: "chart", t: "Follow-through charts", d: "See completion, overdue work and what your meetings leave vague." },
  { icon: "team", t: "Roles and a log", d: "Demo roles show who may edit and approve. Every change is listed." },
];

export default function Landing() {
  return (
    <SiteShell name="MeetingActions AI" tagline="Transcript in, accountable actions out" repo="https://github.com/akshay-official-me/meetingactions-ai">
      <Hero>
        <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground hover:opacity-85`}>Open the demo workspace</Link>
        <a href="#how" className={`${cta} border border-foreground/30 bg-card hover:bg-muted`}>How it works</a>
        <p className="w-full text-xs text-muted-foreground">Free, no card, no key needed. Your data stays in your browser.</p>
      </Hero>
      <section id="how" aria-labelledby="how-h" className="scroll-mt-4 pt-6">
        <h2 id="how-h" className="text-3xl">How it works</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">{STEPS.map((x, i) => <li key={x.t} className="ticket p-4 pl-5"><p className="kicker">Step {i + 1}</p><h3 className="mt-1 text-xl">{x.t}</h3><p className="mt-1.5 text-sm text-muted-foreground">{x.d}</p></li>)}</ol>
      </section>
      <section aria-labelledby="in-h" className="pt-12">
        <h2 id="in-h" className="text-3xl">In the workspace</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">{FEATURES.map((x) => <li key={x.t} className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-foreground/30 bg-card shadow-[3px_3px_0_0_var(--marker)]"><Icon name={x.icon} /></span><div><h3 className="text-lg">{x.t}</h3><p className="text-sm text-muted-foreground">{x.d}</p></div></li>)}</ul>
      </section>
      <section aria-labelledby="honest-h" className="ticket mt-12 p-5 pl-6">
        <h2 id="honest-h" className="text-2xl">What this demo is not</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">There is no server, no real sign-in and no connection to your calendar, chat or mail. It does not record meetings. The rule-based reader is not an AI model and will miss wording it does not know.</p>
        <Link href="/signin/" className={`${cta} mt-4 bg-primary text-primary-foreground`}>Try it with the sample meetings</Link>
      </section>
    </SiteShell>
  );
}
