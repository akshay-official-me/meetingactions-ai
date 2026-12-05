import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";
import { IconRepo, Logo } from "./icons";

export function SiteShell({ name, tagline, repo, children }: { name: string; tagline: string; repo: string; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[78rem] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <p className="truncate font-display text-lg font-bold tracking-tight">{name}</p>
            <p className="hidden truncate border-l border-border pl-3 font-record italic text-muted-foreground md:block">{tagline}</p>
          </div>
          <nav aria-label="Site" className="flex items-center gap-2">
            <a href={repo} aria-label="GitHub repository" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium hover:bg-muted"><IconRepo /><span className="hidden sm:inline">Source</span></a>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[78rem] flex-1 px-4 pb-20 pt-8 sm:px-6">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Built by Akshay Kumar, available for freelance AI and full-stack projects. Open-source (MIT) portfolio demo. The sample company and meeting are fictional.
      </footer>
    </>
  );
}
