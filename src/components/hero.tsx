import type { ReactNode } from "react";

const strips = [
  { y: 14, w: [120, 70], hit: false }, { y: 54, w: [150, 60], hit: true }, { y: 94, w: [90, 110], hit: false },
  { y: 134, w: [140, 80], hit: true }, { y: 174, w: [110, 90], hit: false }, { y: 214, w: [160, 50], hit: true }, { y: 254, w: [100, 100], hit: false },
];
const cards = [
  { y: 20, hit: 1, title: 150, owner: "MW", due: "Thu 3", amber: false },
  { y: 112, hit: 3, title: 120, owner: "ID", due: "Fri 4", amber: false },
  { y: 204, hit: 5, title: 140, owner: "?", due: "no date", amber: true },
];

export function Hero({ children }: { children?: ReactNode }) {
  return (
    <section aria-labelledby="hero-h" className="relative grid items-center gap-8 pb-8 pt-2 lg:grid-cols-[1.05fr_1fr]">
      <div className="dotgrid pointer-events-none absolute inset-x-0 -top-8 h-72 opacity-70" aria-hidden />
      <div className="relative">
        <p className="kicker rise">For ops leads who are tired of chasing</p>
        <h1 id="hero-h" className="rise mt-3 text-[2.4rem] leading-[1.02] sm:text-6xl">
          Every action item, tied to <span className="mk">the line that said it.</span>
        </h1>
        <p className="rise mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Paste a meeting transcript. Get decisions and actions with owners and due dates. Whatever the room left vague is flagged for you instead of guessed. Follow-up emails wait for your approval, and nothing is ever sent.
        </p>
        <div className="rise mt-6 flex flex-wrap items-center gap-3">{children}</div>
      </div>
      <svg viewBox="0 0 560 300" role="img" aria-label="Illustration: highlighted lines of a transcript connect to three action cards, one of which is flagged because its owner is unclear." className="relative hidden w-full lg:block">
        <defs><clipPath id="cl"><rect x="0" y="0" width="262" height="290" rx="10" /></clipPath></defs>
        <rect x="0.5" y="0.5" width="262" height="290" rx="10" fill="var(--card)" stroke="var(--border)" />
        <g clipPath="url(#cl)">
          {strips.map((s, i) => (
            <g key={i}>
              <text x="12" y={s.y + 18} fontFamily="var(--font-mono)" fontSize="10" fill="var(--muted-foreground)">{String(i * 3 + 2).padStart(2, "0")}</text>
              {s.hit && <rect className="sweep" x="34" y={s.y + 2} width={s.w[0] + s.w[1] + 12} height="22" rx="3" fill="var(--marker)" opacity="0.38" style={{ animationDelay: `${300 + i * 120}ms` }} />}
              <rect x="40" y={s.y + 8} width={s.w[0]} height="9" rx="4.5" fill="var(--foreground)" opacity="0.7" />
              <rect x={46 + s.w[0]} y={s.y + 8} width={s.w[1]} height="9" rx="4.5" fill="var(--foreground)" opacity="0.28" />
            </g>
          ))}
        </g>
        {cards.map((c, i) => (
          <g key={i}>
            <path className="draw" style={{ ["--len" as string]: 140, animationDelay: `${700 + i * 150}ms` }} d={`M262 ${strips[c.hit].y + 13} C 300 ${strips[c.hit].y + 13}, 296 ${c.y + 36}, 330 ${c.y + 36}`} stroke="var(--marker)" strokeWidth="2" fill="none" strokeLinecap="round" />
            <circle cx="262" cy={strips[c.hit].y + 13} r="3.5" fill="var(--marker)" />
            <rect x="330.5" y={c.y + 0.5} width="228" height="72" rx="8" fill="var(--card)" stroke={c.amber ? "var(--amber)" : "var(--border)"} strokeWidth={c.amber ? 1.5 : 1} />
            <rect x="330.5" y={c.y + 0.5} width="4" height="72" rx="2" fill={c.amber ? "var(--amber)" : "var(--foreground)"} />
            <rect x="346" y={c.y + 14} width={c.title} height="9" rx="4.5" fill="var(--foreground)" opacity="0.75" />
            <rect x="346" y={c.y + 29} width={c.title - 40} height="7" rx="3.5" fill="var(--foreground)" opacity="0.25" />
            <circle cx="360" cy={c.y + 54} r="9" fill={c.amber ? "none" : "var(--foreground)"} stroke={c.amber ? "var(--amber)" : "none"} strokeWidth="1.5" strokeDasharray={c.amber ? "3 2.5" : undefined} />
            <text x="360" y={c.y + 57.5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="9" fontWeight="700" fill={c.amber ? "var(--amber)" : "var(--background)"}>{c.owner}</text>
            <rect x="378" y={c.y + 44} width={c.amber ? 78 : 62} height="20" rx="10" fill="none" stroke={c.amber ? "var(--amber)" : "var(--border)"} />
            <text x={378 + (c.amber ? 39 : 31)} y={c.y + 58} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill={c.amber ? "var(--amber)" : "var(--muted-foreground)"}>{c.due}</text>
          </g>
        ))}
      </svg>
    </section>
  );
}
