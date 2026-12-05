"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  { href: "/app/", label: "Desk", icon: "home", key: "o" },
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
const typing = (t: EventTarget | null) => /INPUT|TEXTAREA|SELECT/.test((t as HTMLElement | null)?.tagName ?? "");
const SHORTCUTS = [["⌘K / Ctrl K", "Command palette: jump to a page or meeting"], ["g then o / m / a / p / n / l", "Desk, Meetings, Actions, Approvals, Analytics, Activity"], ["n", "New meeting"], ["/", "Focus the search box on this page"], ["?", "This list"], ["Esc", "Close dialogs and menus"]];

export const Loading = () => (
  <div className="space-y-4" aria-busy="true">
    <p className="sr-only" role="status">Loading</p>
    <Skeleton className="h-9 w-1/2" /><Skeleton className="h-24" /><Skeleton className="h-64" />
  </div>
);

export function AppShell({ children }: { children: ReactNode }) {
  return <ToastProvider><Inner>{children}</Inner></ToastProvider>;
}

function Inner({ children }: { children: ReactNode }) {
  const [s, update] = useDb();
  const router = useRouter();
  const path = usePathname();
  const [navAt, setNavAt] = useState<string | null>(null);
  const [moreAt, setMoreAt] = useState<string | null>(null);
  const [bellAt, setBellAt] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [resetting, setResetting] = useState(false);
  // Menus remember the page they were opened on, so any navigation closes them.
  const navOpen = navAt === path, bell = bellAt === path, more = moreAt === path;
  const signedOut = !!s && !s.me;
  useEffect(() => { if (signedOut) router.replace("/signin/"); }, [signedOut, router]);
  const canEdit = !!s && allowed(s, "edit");
  useEffect(() => {
    let g = 0;
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) setPalette(true); else setPalette(false); return; }
      if (e.key === "Escape") { setNavAt(null); setBellAt(null); setMoreAt(null); return; }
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

  useEffect(() => {
    if (!more) return;
    const h = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.("[data-more]")) setMoreAt(null); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [more]);

  const user = s ? me(s) : null;
  if (!s || !user) {
    return (
      <div className="min-h-screen">
        <div className="h-16 border-b border-border px-4 py-3"><Skeleton className="h-10 max-w-xl" /></div>
        <div className="mx-auto max-w-[78rem] p-6"><Loading /></div>
      </div>
    );
  }
  const unread = s.notices.filter((n) => !n.read).length;
  const counts: Record<string, number> = { "/app/actions/": needsCallRows(s).length, "/app/approvals/": draftQueue(s).filter((x) => x.d.status === "pending").length };
  const active = (h: string) => (h === "/app/" ? path === "/app/" : path.startsWith(h) || (h === "/app/meetings/" && (path.startsWith("/app/meeting") || path.startsWith("/app/new"))));
  const count = (n: Nav, cls = "") => counts[n.href] > 0 && <span className={cn("rounded-full bg-amber/15 px-1.5 font-mono text-[10px] font-semibold leading-4 text-amber", cls)}>{counts[n.href]}<span className="sr-only"> waiting</span></span>;
  const tool = "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full hover:bg-muted";

  const row = (n: Nav) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} onClick={() => { setNavAt(null); setMoreAt(null); }}
      className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm", active(n.href) ? "bg-marker/15 font-semibold" : "hover:bg-muted")}>
      <Icon name={n.icon} /><span className="flex-1">{n.label}</span>{count(n)}
    </Link>
  );
  const note = (
    <div className="text-xs text-muted-foreground">
      <p className="break-words font-semibold text-foreground">{s.settings.desk}</p>
      <p>Sample data from a fictional company. Saved in this browser only.</p>
    </div>
  );
  const drawer = (
    <div className="flex flex-col gap-0.5 px-3 pb-4">
      <nav aria-label="Main menu" className="flex flex-col gap-0.5">{[...NAV, ...NAV2].map(row)}</nav>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-border px-3 pt-3">{note}<ThemeToggle /></div>
      <button type="button" className="min-h-11 self-start px-3 text-xs font-medium underline underline-offset-4" onClick={() => { setNavAt(null); setHelp(true); }}>Keyboard shortcuts</button>
    </div>
  );

  return (
    <WorkspaceCtx.Provider value={{ s, update }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background">
          <div className="mx-auto flex h-16 w-full max-w-[78rem] items-center gap-1 px-3 sm:px-6">
            <Link href="/app/" className="flex min-h-11 min-w-11 shrink-0 items-center gap-2.5" aria-label="MeetingActions, your desk"><Logo /><span className="hidden font-display text-[1.05rem] font-bold tracking-tight min-[430px]:inline lg:hidden xl:inline">MeetingActions</span></Link>
            <nav aria-label="Main" className="ml-3 hidden h-full items-stretch lg:flex xl:ml-6">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
                  className={cn("relative flex min-w-11 items-center justify-center gap-1.5 px-2.5 text-sm xl:px-3", active(n.href) ? "font-semibold after:absolute after:inset-x-2.5 after:-bottom-px after:h-[3px] after:rounded-full after:bg-marker" : "text-muted-foreground hover:text-foreground")}>
                  {n.label}{count(n)}
                </Link>
              ))}
              <div className="relative flex items-stretch" data-more>
                <button type="button" aria-expanded={more} onClick={() => setMoreAt(more ? null : path)} className={cn("flex min-w-11 items-center gap-1 px-2.5 text-sm", NAV2.some((n) => active(n.href)) ? "font-semibold" : "text-muted-foreground hover:text-foreground")}>More<Icon name="chevron" size={12} className="rotate-90" /></button>
                {more && <div className="rise absolute left-0 top-[calc(100%-0.25rem)] z-40 w-60 rounded-2xl border border-border bg-card p-1.5 shadow-[var(--lift)] ring-1 ring-foreground/10">{NAV2.map(row)}<div className="mt-1 border-t border-border px-3 pt-2 pb-1">{note}<button type="button" className="min-h-11 text-xs font-medium underline underline-offset-4" onClick={() => { setMoreAt(null); setHelp(true); }}>Keyboard shortcuts</button></div></div>}
              </div>
            </nav>
            <div className="flex-1" />
            {canEdit && <Link href="/app/new/" aria-label="New meeting" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground hover:opacity-85 xl:px-4"><Icon name="plus" size={16} /><span className="hidden xl:inline">New meeting</span></Link>}
            <button type="button" onClick={() => setPalette(true)} className={tool} aria-label="Open command palette"><Icon name="search" size={18} /></button>
            <div className="relative">
              <button type="button" onClick={() => setBellAt(bell ? null : path)} className={tool} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={bell}>
                <Icon name="bell" />{unread > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-primary px-1 text-center font-mono text-[10px] leading-4 text-primary-foreground">{unread}</span>}
              </button>
              {bell && (
                <div className="rise fixed inset-x-3 top-16 z-40 rounded-2xl border border-border bg-card shadow-[var(--lift)] ring-1 ring-foreground/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80" role="region" aria-label="Notification list">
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
            <span className="hidden lg:inline-flex"><ThemeToggle /></span>
            <UserMenu user={user} onSignOut={() => { update((x) => signOut(x).s); router.replace("/signin/"); }} />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[78rem] flex-1 px-4 pb-10 pt-6 sm:px-6 lg:pt-9" tabIndex={-1}><Suspense fallback={<Loading />}>{children}</Suspense></main>
        <footer className="no-print mx-auto w-full max-w-[78rem] px-4 pb-24 text-xs text-muted-foreground sm:px-6 lg:pb-6">Sample data from a fictional company. Saved in this browser only.</footer>
        <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.slice(0, 4).map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cn("relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px]", active(n.href) ? "font-semibold before:absolute before:inset-x-5 before:top-0 before:h-[3px] before:rounded-full before:bg-marker" : "text-muted-foreground")}>
              <span className="relative"><Icon name={n.icon} />{count(n, "absolute -top-1.5 left-3.5")}</span>{n.label}
            </Link>
          ))}
          <button type="button" aria-label="Open navigation" onClick={() => setNavAt(path)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground"><Icon name="menu" />More</button>
        </nav>
        <NavDrawer open={navOpen} onClose={() => setNavAt(null)}>{drawer}</NavDrawer>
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
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Navigation" className="mx-0 mb-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-t border-border bg-card p-0 text-foreground backdrop:bg-black/55 lg:hidden">
      {open && <div className="flex flex-col">
        <button type="button" className="min-h-11 min-w-11 self-end px-5 pt-1 text-sm font-semibold" onClick={onClose}>Close</button>
        {children}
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
      <button type="button" onClick={() => setAt(open ? null : path)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-marker font-mono text-xs font-bold text-[#14040b]">{user.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span></button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-24px)] rounded-2xl border border-border bg-card p-2 shadow-[var(--lift)] ring-1 ring-foreground/10">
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
