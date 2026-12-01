# QA report: meetingactions-ai

**Verdict: PASS** (functional, security, design). Commit a9a2bf2, live https://meetingactions-ai.pages.dev, checked 1 Dec 2026 by QA & Security Engineer.
**Design review: no generic AI look: PASS**

## Evidence
- Clean clone: `npm ci`, lint clean, 38 unit tests pass, build OK, `npm audit --omit=dev` 0 vulnerabilities.
- Repo e2e against live (Chromium): 10/10 (sample flow, hostile transcript, BYOK mocked success and failure, axe + 44px at 360/1280 light/dark, no horizontal scroll at 360).
- Headers, 3 curls, all 200: CSP (default-src 'self', connect-src only the 3 AI providers, object-src none, frame-ancestors none), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- Approval gate: a draft with a vague date cannot be approved; Copy and .eml appear only after approval; editing the text withdraws approval (e2e + my read of `email.ts`).
- Exports: CSV cells starting `= + - @ tab | %` get a leading apostrophe (`export.ts:8`); Markdown escapes `=1\+1`; .eml strips CR/LF from headers and base64-encodes the body, so no header injection. Hostile transcript: 0 injected `<img>` or `<script>`, no dialogs, markup shown as text.
- Speakers beginning with `= + @ -` are not parsed as owners, so no formula reached the CSV in my probe.
- Empty transcript: "Find the actions" is disabled. BYOK key lives in memory only (no storage, no cookies).
- Dark applies on load for both OS dark and a saved dark choice; no #418; fonts load (Familjen Grotesk, Figtree, Martian Mono); no overflow at 360.
- Lighthouse mobile: performance 97, accessibility 100, best practices 100, SEO 100, CLS 0, LCP 0.9 s.
- No secrets in git history or tracked files.

## Design review (screenshots: `docs/design-review/qa-*`, 1280 and 360, light and dark, home / actions / emails)
- Own identity: pink highlighter marks evidence, mono labels, ink-on-fog palette. The hero shows a transcript with highlighted lines linked to action cards, so the visual explains the product.
- Distinct from the other demos (ClauseCheck is serif and blue-editorial; the dashboards are grid and chart led).
- Reads as a product: stat tiles, tabs, evidence chips (L4 00:01:34), split transcript pane that highlights the source line.

## Low, not blocking (optional polish)
1. At 360px the tab bar scrolls sideways and "Audit" is clipped with no hint. Add a fade edge or let the labels wrap.
2. The "Only the 5 that need my call" checkbox is an unstyled white box in dark mode. Give it the themed checkbox style.
3. Hero highlight wraps with a stray leading space on the second line of "the line that said it." at 1280.

## Not verified
Live BYOK with a real provider key (mocked only); Firefox and WebKit on live; real print output; screen reader; reduced motion; the saved-dark/hydration case has no repo e2e (I checked it by hand).
