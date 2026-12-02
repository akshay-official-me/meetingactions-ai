"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, IconPlay, Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { ToastProvider, useToast } from "@/components/kit/toast";
import { Button, Dialog, Skeleton, fieldCls } from "@/components/kit/ui";
import { readNotices, signOut } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { allowed, me, ROLE_LABEL, type Member, type State } from "@/lib/db";
import { draftQueue, needsCallRows } from "@/lib/derive";
import { useDb } from "@/lib/use-db";
import { meetingHref, ResetDialog } from "./parts";
import { WorkspaceCtx } from "./workspace";

type Nav = { href: string; label: string; icon: string; key?: string };
const NAV: Nav[] = [
  { href: "/app/", label: "Overview", icon: "home", key: "o" },
  { href: "/app/meetings/", label: "Meetings", icon: "meetings", key: "m" },
  { href: "/app/actions/", label: "Actions", icon: "actions", key: "a" },
  { href: "/app/approvals/", label: "Approvals", icon: "approve", key: "p" },
  { href: "/app/analytics/", label: "Analytics", icon: "chart", key: "n" },
  { href: "/app/activity/", label: "Activity", icon: "log", key: "l" },
];
const NAV2: Nav[] = [
  { href: "/app/team/", label: "Team", icon: "team" },
  { href: "/app/integrations/", label: "Integrations & API", icon: "plug" },
  { href: "/app/billing/", label: "Usage & billing", icon: "card" },
  { href: "/app/settings/", label: "Settings", icon: "gear" },
];
const LABELS: Record<string, string> = { app: "Workspace", new: "New meeting", meeting: "Meeting", ...Object.fromEntries([...NAV, ...NAV2].slice(1).map((n) => [n.href.split("/")[2], n.label])) };
const typing = (t: EventTarget | null) => /INPUT|TEXTAREA|SELECT/.test((t as HTMLElement | null)?.tagName ?? "");
const SHORTCUTS = [["⌘K / Ctrl K", "Command palette: jump to a page or meeting"], ["g then o / m / a / p / n / l", "Overview, Meetings, Actions, Approvals, Analytics, Activity"], ["n", "New meeting"], ["/", "Focus the search box on this page"], ["?", "This list"], ["Esc", "Close dialogs and menus"]];

export const Loading = () => (
  <div className="space-y-4" aria-busy="true">
    <p className="sr-only" role="status">Loading</p>
    <Skeleton className="h-9 w-1/2" /><Skeleton className="h-24" /><Skeleton className="h-64" />
  </div>
);

export function AppShell({ children }: { children: ReactNode }) {
  return <ToastProvider><Inner>{children}</Inner></ToastProvider>;
}

function Crumbs({ s }: { s: State }) {
  const path = usePathname();
  const id = useSearchParams().get("id") ?? "";
  const segs = path.split("/").filter(Boolean);
  const crumbs = segs.map((seg, i) => ({ label: LABELS[seg] ?? seg, href: "/" + segs.slice(0, i + 1).join("/") + "/" }));
  if (segs[1] === "meeting" || segs[1] === "new") crumbs.splice(1, 0, { label: "Meetings", href: "/app/meetings/" });
  if (segs[1] === "meeting" && Object.hasOwn(s.meetings, id)) crumbs[2] = { label: s.meetings[id].title, href: meetingHref(id) };
  return (
    <ol className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
      {crumbs.map((c, i) => (
        <li key={c.href} className={cn("flex min-w-0 items-center gap-1.5", i === 0 && "shrink-0")}>
          {i > 0 && <Icon name="chevron" size={12} className="shrink-0" />}
          {i === crumbs.length - 1 ? <span aria-current="page" className="truncate font-semibold text-foreground">{c.label}</span> : <Link href={c.href} className="flex min-h-11 min-w-11 items-center hover:text-foreground hover:underline"><span className="truncate">{c.label}</span></Link>}
        </li>
      ))}
    </ol>
  );
}

function Inner({ children }: { children: ReactNode }) {
  const [s, update] = useDb();
  const router = useRouter();
  const path = usePathname();
  const [navAt, setNavAt] = useState<string | null>(null);
  const [bellAt, setBellAt] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [resetting, setResetting] = useState(false);
  // Menus remember the page they were opened on, so any navigation closes them.
  const navOpen = navAt === path, bell = bellAt === path;
  const signedOut = !!s && !s.me;
  useEffect(() => { if (signedOut) router.replace("/signin/"); }, [signedOut, router]);
  const canEdit = !!s && allowed(s, "edit");
  useEffect(() => {
    let g = 0;
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) setPalette(true); else setPalette(false); return; }
      if (e.key === "Escape") { setNavAt(null); setBellAt(null); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || document.querySelector("dialog[open]")) return;
      const to = Date.now() - g < 1200 ? NAV.find((n) => n.key === e.key) : undefined;
      if (to) { g = 0; e.preventDefault(); router.push(to.href); }
      else if (e.key === "g") g = Date.now();
      else if (e.key === "?") setHelp(true);
      else if (e.key === "n" && canEdit) { e.preventDefault(); router.push("/app/new/"); }
      else if (e.key === "/") { const el = document.querySelector<HTMLElement>("[data-search]"); if (el) { e.preventDefault(); el.focus(); } }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [router, canEdit]);

  const user = s ? me(s) : null;
  if (!s || !user) {
    return (
      <div className="flex min-h-screen">
        <div className="hidden w-60 shrink-0 border-r border-border p-4 lg:block">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="mb-3 h-8" />)}</div>
        <div className="flex-1 p-6"><Loading /></div>
      </div>
    );
  }
  const unread = s.notices.filter((n) => !n.read).length;
  const counts: Record<string, number> = { "/app/actions/": needsCallRows(s).length, "/app/approvals/": draftQueue(s).filter((x) => x.d.status === "pending").length };
  const active = (h: string) => (h === "/app/" ? path === "/app/" : path.startsWith(h) || (h === "/app/meetings/" && (path.startsWith("/app/meeting") || path.startsWith("/app/new"))));

  const navLink = (n: Nav) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} onClick={() => setNavAt(null)}
      className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm", active(n.href) ? "bg-muted font-semibold shadow-[inset_4px_0_0_var(--marker)]" : "hover:bg-muted")}>
      <Icon name={n.icon} /><span className="flex-1">{n.label}</span>
      {counts[n.href] > 0 && <span className="rounded-full border border-amber/50 bg-amber/10 px-2 font-mono text-[11px] text-amber">{counts[n.href]}<span className="sr-only"> waiting</span></span>}
    </Link>
  );
  const sidebar = (
    <nav aria-label="Main" className="rail flex h-full flex-col gap-0.5 overflow-y-auto p-3">
      <Link href="/app/" onClick={() => setNavAt(null)} className="mb-2 flex min-h-11 items-center gap-2.5 px-1"><Logo /><span className="font-display text-lg font-bold tracking-tight">MeetingActions</span></Link>
      {canEdit && <Link href="/app/new/" onClick={() => setNavAt(null)} className="mb-3 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:opacity-85"><Icon name="plus" size={16} />New meeting</Link>}
      {NAV.map(navLink)}
      <p className="kicker mt-4 px-3 pb-1">Workspace</p>
      {NAV2.map(navLink)}
      <div className="mt-auto pt-3 text-xs text-muted-foreground">
        <p className="break-words font-semibold text-foreground">{s.settings.desk}</p>
        <p>Sample data from a fictional company. Saved in this browser only.</p>
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => { setNavAt(null); setHelp(true); }}>Keyboard shortcuts</button>
      </div>
    </nav>
  );

  return (
    <WorkspaceCtx.Provider value={{ s, update }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-border lg:block">{sidebar}</aside>
        <NavDrawer open={navOpen} onClose={() => setNavAt(null)}>{sidebar}</NavDrawer>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-background px-3 sm:px-5">
            <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card lg:hidden" aria-label="Open navigation" onClick={() => setNavAt(path)}><Icon name="menu" /></button>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 text-sm sm:block"><Suspense><Crumbs s={s} /></Suspense></nav>
            <div className="flex-1 sm:hidden" />
            <button type="button" onClick={() => setPalette(true)} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground hover:bg-muted" aria-label="Open command palette">
              <Icon name="search" size={16} /><span className="hidden md:inline">Jump to</span><kbd className="hidden rounded border border-border px-1.5 font-mono text-[11px] md:inline">⌘K</kbd>
            </button>
            <div className="relative">
              <button type="button" onClick={() => setBellAt(bell ? null : path)} className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card hover:bg-muted" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={bell}>
                <Icon name="bell" />{unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center font-mono text-[11px] text-primary-foreground">{unread}</span>}
              </button>
              {bell && (
                <div className="fixed inset-x-3 top-14 z-40 rounded-xl border border-foreground/40 bg-card shadow-[5px_5px_0_0_var(--marker)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80" role="region" aria-label="Notification list">
                  <div className="flex items-center justify-between border-b border-border px-4 py-1"><p className="text-sm font-semibold">Notifications</p><button type="button" className="min-h-11 text-xs underline" onClick={() => update((x) => readNotices(x).s)}>Mark all read</button></div>
                  <ul className="max-h-80 overflow-y-auto">
                    {s.notices.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nothing yet. You are told here when an approval is withdrawn.</li>}
                    {s.notices.map((n) => (
                      <li key={n.id} className="border-b border-border last:border-0">
                        <button type="button" className="block min-h-11 w-full px-4 py-2.5 text-left hover:bg-muted" onClick={() => { update((x) => ({ ...x, notices: x.notices.map((m) => (m.id === n.id ? { ...m, read: true } : m)) })); setBellAt(null); if (n.href?.startsWith("/app/")) router.push(n.href); }}>
                          <span className="flex items-center gap-2 text-sm font-semibold">{!n.read && <><span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-marker" /><span className="sr-only">Unread:</span></>}{n.title}</span>
                          <span className="mt-0.5 block break-words text-xs text-muted-foreground">{n.body} · {formatDate(n.at.slice(0, 10))}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <ThemeToggle />
            <UserMenu user={user} onSignOut={() => { update((x) => signOut(x).s); router.replace("/signin/"); }} />
          </header>
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6" tabIndex={-1}><Suspense fallback={<Loading />}>{children}</Suspense></main>
        </div>
      </div>
      <Dialog open={palette} onClose={() => setPalette(false)} title="Jump to"><Palette s={s} onClose={() => setPalette(false)} onReset={() => setResetting(true)} onHelp={() => setHelp(true)} /></Dialog>
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="space-y-2.5 text-sm">{SHORTCUTS.map(([k, v]) => <div key={k}><dt><kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">{k}</kbd></dt><dd className="mt-0.5 text-muted-foreground">{v}</dd></div>)}</dl>
      </Dialog>
    </WorkspaceCtx.Provider>
  );
}

/** A native modal dialog: focus moves in, stays in, and returns to the menu button on close. */
function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const h = () => { if (wide.matches) ref.current?.close(); };
    wide.addEventListener("change", h);
    return () => wide.removeEventListener("change", h);
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Navigation" className="m-0 h-dvh max-h-none w-72 max-w-[85%] bg-card p-0 text-foreground shadow-xl backdrop:bg-black/55 lg:hidden">
      {open && <div className="flex h-full flex-col">
        <button type="button" className="min-h-11 min-w-11 self-end px-3 text-sm font-semibold" onClick={onClose}>Close</button>
        <div className="min-h-0 flex-1">{children}</div>
      </div>}
    </dialog>
  );
}

function UserMenu({ user, onSignOut }: { user: Member; onSignOut: () => void }) {
  const path = usePathname();
  const [at, setAt] = useState<string | null>(null);
  const open = at === path;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setAt(open ? null : path)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">{user.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-24px)] rounded-xl border border-foreground/40 bg-card p-2 shadow-[5px_5px_0_0_var(--marker)]">
          <div className="px-3 py-2"><p className="text-sm font-semibold">{user.name}</p><p className="break-words text-xs text-muted-foreground">{user.email}</p><p className="mt-1 text-xs">{ROLE_LABEL[user.role]}</p></div>
          <Link href="/app/settings/" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted"><Icon name="gear" size={16} />Settings</Link>
          <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted" onClick={onSignOut}><Icon name="out" size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}

type Cmd = { id: string; label: string; hint: string; run: () => void };
/** Mounted only while the dialog is open, so the query resets each time. It never approves anything. */
function Palette({ s, onClose, onReset, onHelp }: { s: State; onClose: () => void; onReset: () => void; onHelp: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), 30); return () => clearTimeout(t); }, []);
  const go = (href: string) => () => router.push(href);
  const cmds: Cmd[] = [
    ...(allowed(s, "edit") ? [{ id: "new", label: "New meeting", hint: "Action", run: go("/app/new/") }] : []),
    ...[...NAV, ...NAV2].map((n) => ({ id: n.href, label: `Go to ${n.label}`, hint: "Page", run: go(n.href) })),
    { id: "theme", label: "Toggle light / dark", hint: "Action", run: () => { const d = !document.documentElement.classList.contains("dark"); document.documentElement.classList.toggle("dark", d); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch { /* private mode */ } } },
    { id: "help", label: "Keyboard shortcuts", hint: "Help", run: onHelp },
    { id: "reset", label: "Reset demo data", hint: "Action", run: () => { if (allowed(s, "admin")) onReset(); else toast("Only the admin can reset the workspace.", { bad: true }); } },
    ...s.order.map((id) => s.meetings[id]).map((m) => ({ id: m.id, label: `${m.title} · ${formatDate(m.date)}`, hint: m.archived ? "Archived" : "Meeting", run: go(meetingHref(m.id)) })),
  ];
  const t = q.trim().toLowerCase();
  const shown = (t ? cmds.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)) : cmds).slice(0, 14);
  // The palette closes first, so anything it opens appears on top.
  const run = (c?: Cmd) => { if (!c) return; onClose(); setTimeout(c.run, 0); };
  return (
    <>
      <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} role="combobox" aria-expanded="true" aria-controls="pal-list" aria-label="Search pages, meetings and actions" aria-activedescendant={shown[i] ? `pal-${i}` : undefined} placeholder="Search pages and meetings" className={fieldCls}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(shown.length - 1, x + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === "Enter") { e.preventDefault(); run(shown[i]); } }} />
      <ul id="pal-list" role="listbox" aria-label="Results" className="mt-2 max-h-72 overflow-y-auto">
        {shown.map((c, n) => (
          <li key={c.id} id={`pal-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => run(c)} className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm", n === i && "bg-muted shadow-[inset_3px_0_0_var(--marker)]")}>
            <span className="flex min-w-0 items-center gap-2">{c.hint === "Action" && <IconPlay width={12} height={12} />}<span className="truncate">{c.label}</span></span><span className="shrink-0 font-mono text-[11px] text-muted-foreground">{c.hint}</span>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p role="status" className="p-3 text-sm text-muted-foreground">No match. Try part of a meeting name, or “settings”.</p>}
      <div className="mt-2 flex justify-end"><Button variant="ghost" onClick={onClose}>Close</Button></div>
    </>
  );
}
