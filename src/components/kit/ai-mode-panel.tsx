"use client";
import { useAISettings } from "@/lib/ai-settings";
import { DEFAULT_MODELS, type Provider } from "@/lib/llm";
import { cn } from "@/lib/cn";
import { fieldCls } from "./ui";
import { IconLock } from "./icons";

const providers: { id: Provider; label: string }[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "gemini", label: "Gemini" },
];

export function AIModePanel() {
  const s = useAISettings();
  return (
    <section aria-labelledby="ai-mode-h" className="ticket p-4 pl-5" style={{ ["--bar" as string]: "var(--foreground)" }}>
      <h2 id="ai-mode-h" className="text-base">Reader</h2>
      <div role="radiogroup" aria-label="Reader" className="mt-2 grid grid-cols-2 gap-2">
        {([["demo", "Rule-based demo"], ["byok", "My own AI key"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={s.mode === id} onClick={() => s.setMode(id)}
            className={cn("min-h-11 rounded-lg border px-2 py-2 text-sm", s.mode === id ? "border-foreground bg-foreground font-semibold text-background" : "border-border hover:bg-muted")}>
            {label}
          </button>
        ))}
      </div>
      {s.mode === "demo" ? (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          No AI model runs in this mode. A rule-based reader looks for wording such as &ldquo;I&rsquo;ll&hellip;&rdquo; or &ldquo;Tom, can you&hellip;&rdquo;, so it misses what is phrased in ways it does not know. Free, no key, works for everyone.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="prov">Provider</label>
            <select id="prov" value={s.provider} onChange={(e) => s.setProvider(e.target.value as Provider)} className={cn(fieldCls, "w-auto")}>
              {providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <label className="sr-only" htmlFor="model">Model</label>
            <input id="model" value={s.model} onChange={(e) => s.setModel(e.target.value)} placeholder={DEFAULT_MODELS[s.provider]} className={cn(fieldCls, "min-w-0 flex-1")} />
          </div>
          <label className="sr-only" htmlFor="key">API key</label>
          <input id="key" type="password" autoComplete="off" spellCheck={false} value={s.apiKey} onChange={(e) => s.setApiKey(e.target.value)} placeholder="Paste your API key" className={fieldCls} />
          <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
            <IconLock className="mt-0.5 shrink-0" width={16} height={16} /><span>Your key stays in this browser tab&apos;s memory. It is never saved, logged or sent anywhere except directly to the provider you pick. Reloading clears it. The model&rsquo;s answer is checked: any item whose quote is not in the transcript is dropped.</span>
          </p>
        </div>
      )}
    </section>
  );
}
