"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SiteShell } from "@/components/kit/site-shell";
import { Button, Card, Field, fieldCls, linkCls, Skeleton } from "@/components/kit/ui";
import { signIn, signUp, type Result } from "@/lib/actions";
import { me, ROLE_LABEL, type State } from "@/lib/db";
import { DEMO_USER } from "@/lib/seed";
import { useDb } from "@/lib/use-db";

export default function SignIn() {
  const [s, update] = useDb();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "" });
  const [error, setError] = useState("");
  const go = (fn: (x: State) => Result) => {
    let e: string | undefined;
    update((x) => { const r = fn(x); e = r.error; return r.s; });
    if (e) setError(e); else router.push("/app/");
  };
  return (
    <SiteShell name="MeetingActions AI" tagline="Transcript in, accountable actions out" repo="https://github.com/akshay-official-me/meetingactions-ai">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-20">
        <div>
          <h1 className="text-4xl sm:text-6xl sm:leading-[0.98]">Take a seat at the <span className="mk">demo desk</span></h1>
          <p className="mt-5 max-w-md text-muted-foreground">This is a demo with no accounts server and no passwords. Everything, including a profile you create, stays in this browser. The sample company, Calder &amp; Finch, is fictional.</p>
          <figure aria-hidden className="sheet mt-8 hidden max-w-md py-2 lg:block">
            {[["11", "Priya Nair", "Tom, can you check the penalty clause wording with legal?", true], ["12", "Tom Okafor", "Yes, I can do that, but legal won't reply before next week.", true], ["16", "Priya Nair", "We've agreed the holiday-hours notice goes out as a plain email, not the newsletter template.", false]].map(([n, who, text, on]) => <div key={n as string} className={`ln ${on ? "ln-ev" : ""}`}><span className="ln-no">{n}</span><div><b className="text-xs">{who}</b><p className="ln-text"><span>{text}</span></p></div></div>)}
            <figcaption className="px-5 pb-1 pt-2 text-[11px] text-muted-foreground">Sample lines from a fictional meeting</figcaption>
          </figure>
        </div>
        <div className="min-w-0">
        {!s ? <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-40" /></div> : <>
          {me(s) && <p className="mt-4 text-sm">You are signed in as <b>{me(s)!.name}</b>. <Link href="/app/" className={linkCls}>Open the workspace</Link></p>}
          <Button className="mt-3 min-h-14 w-full !text-base" onClick={() => go((x) => signIn(x, x.members.some((m) => m.id === DEMO_USER && m.status === "active") ? DEMO_USER : x.members.find((m) => m.status === "active")!.id))}>Open the one-click demo account</Button>
          <h2 className="mt-7 text-xl">Or try another role</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {s.members.filter((m) => m.status === "active").map((m) => <li key={m.id}><button type="button" onClick={() => go((x) => signIn(x, m.id))} className="ticket block min-h-11 w-full p-3 pl-5 text-left hover:bg-muted"><span className="block break-words font-semibold">{m.name}</span><span className="block text-xs text-muted-foreground">{ROLE_LABEL[m.role]}</span></button></li>)}
          </ul>
          <Card className="mt-7">
            <h2 className="text-xl">Create a demo profile</h2>
            <form noValidate className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); go((x) => signUp(x, form)); }}>
              <Field label="Your name"><input autoComplete="name" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldCls} /></Field>
              <Field label="Email" hint="Not sent anywhere. Any address will do."><input type="email" autoComplete="email" value={form.email} maxLength={120} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldCls} /></Field>
              {error && <p role="alert" className="text-sm text-amber">{error}</p>}
              <Button type="submit" variant="outline">Sign up and start</Button>
            </form>
          </Card>
        </>}
        </div>
      </div>
    </SiteShell>
  );
}
