import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" | "marker" }) {
  return (
    <button
      type="button"
      {...p}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold tracking-tight disabled:cursor-not-allowed disabled:opacity-45",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-85",
        variant === "marker" && "border border-foreground bg-card text-foreground shadow-[3px_3px_0_0_var(--marker)] hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_0_var(--marker)]",
        variant === "outline" && "border border-foreground/30 bg-card hover:border-foreground/70 hover:bg-muted",
        variant === "ghost" && "hover:bg-muted",
        className,
      )}
    />
  );
}
export function Chip({ tone = "plain", className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: "plain" | "amber" | "ok" | "marker" }) {
  return (
    <span
      {...p}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium",
        tone === "plain" && "border-border bg-muted text-muted-foreground",
        tone === "amber" && "border-amber/50 bg-amber/10 text-amber",
        tone === "ok" && "border-ok/50 bg-ok/10 text-ok",
        tone === "marker" && "border-signal/50 bg-marker/10 text-signal",
        className,
      )}
    />
  );
}
export const fieldCls = "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground hover:border-foreground/40";
