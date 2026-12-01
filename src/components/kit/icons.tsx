import type { SVGProps } from "react";
// Custom 20px icons on a 20 grid: 1.75 stroke, round caps. Decorative by default.
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false, ...p });
export const Logo = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 32, height: 32, viewBox: "0 0 32 32", ...p })} strokeWidth={2}>
    <rect x="1" y="1" width="30" height="30" rx="8" fill="var(--primary)" stroke="none" />
    <path d="M8 10.5h11" stroke="var(--primary-foreground)" opacity="0.55" />
    <path d="M8 15.5h16" stroke="var(--marker)" strokeWidth={5} opacity="0.95" />
    <path d="M11 15.5l2.6 2.6 5.4-5.4" stroke="var(--primary-foreground)" strokeWidth={2.2} />
    <path d="M8 21.5h8" stroke="var(--primary-foreground)" opacity="0.55" />
  </svg>
);
export const IconSun = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="10" cy="10" r="3.3" /><path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" /></svg>;
export const IconMoon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M16.4 11.8A6.8 6.8 0 018.2 3.6a6.8 6.8 0 108.2 8.2z" /></svg>;
export const IconClose = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 5l10 10M15 5L5 15" /></svg>;
export const IconLock = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="4.5" y="9" width="11" height="8" rx="2" /><path d="M7 9V6.8a3 3 0 016 0V9" /></svg>;
export const IconRepo = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 3.5h9.5a1 1 0 011 1v11a1 1 0 01-1 1H5a1.5 1.5 0 01-1.5-1.5v-10A1.5 1.5 0 015 3.5z" /><path d="M7 3.5v13M9.5 7h3.5" /></svg>;
export const IconUpload = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 13V4M6.5 7.5L10 4l3.5 3.5M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" /></svg>;
export const IconDownload = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 4v9M6.5 9.5L10 13l3.5-3.5M4 15.5h12" /></svg>;
export const IconCopy = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5a1.5 1.5 0 00-1.5-1.5H5A1.5 1.5 0 003.5 5v6.5A1.5 1.5 0 005 13h2" /></svg>;
export const IconCheck = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4.5 10.5l3.6 3.6 7.4-8" /></svg>;
export const IconFlag = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 17V3.5M5 4.5h8.5l-1.7 3 1.7 3H5" /></svg>;
export const IconMail = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="3" y="4.5" width="14" height="11" rx="2" /><path d="M3.5 6l6.5 5 6.5-5" /></svg>;
export const IconPlay = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M7 4.5v11l8.5-5.5z" /></svg>;
export const IconTrash = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6" /></svg>;
export const IconQuote = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 5.5h12M4 10h8M4 14.5h12" /></svg>;
