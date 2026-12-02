# QA: MeetingActions upgrade, live https://meetingactions-ai.pages.dev, commit 32590cc

**Verdict: FAIL** (2 blockers, 3 medium, 1 low). Checked 2 Dec 2026 (IST) by QA & Security Engineer. Live JS chunks match a clean local build (12/12).
**Design review: no generic AI look: PASS**

## Defects

**1. BLOCKER: an older Undo marks newer hand-written work as machine text, then "Read again" removes it without asking.** Reproduced live.
- Wording: `/app/meeting/?id=m-ops`, first action: Edit wording, type "First rewrite", Done editing. Edit again, type "Second careful rewrite typed by hand", Done. Click Undo on the **first** (older) toast. Text stays. Transcript tab, "Read again": no dialog, text reverts to "Send the agency request to Tom".
- Owner: on "Publish the rota or people will book flights" choose Priya Nair, then Marcus Webb. Undo the older toast: Marcus Webb stays but "Owner unclear" returns. "Read again": owner cleared, no dialog.
- Cause: `src/lib/actions.ts` `undoChange`/`revert` merges field by field, so the value is kept (changed since) while `humanText`/`humanOwner` is reverted to false.
- Fix: revert value and flag as one unit (`text`+`humanText`; `owner`+`humanOwner`; `due`+`humanDue`+`dueNote`; check `done`+`doneAt`). If the value changed since, keep all of them. Add unit and e2e tests for both repros. (Due-date variant is from code reading, not run.)

**2. BLOCKER: damaged saved data still shows error screens.** Reproduced live by editing localStorage `meetingactions:v2` when signed in.
- a. Set `clockOrigin` to `-1e18`: `/app/` pages show Next's "This page couldn't load" (only Reload/Back; "Invalid time value"). Survives reload, no reset offered.
- b. Set every `audit[].at` to `"2026"` (or `"March 1, 2026"`): Activity and a meeting's History tab show "Something went wrong". Create a demo API key, set its `createdAt` to `"2026"`: Integrations does the same. Reset there asks first, but costs all saved work.
- Fix: `src/lib/db.ts`: accept `clockOrigin` only if finite and between 0 and `Date.now()`, else 0; make `isTime`/`time` normalise to `new Date(v).toISOString()` (or reject). Add an error boundary above the app shell with "Reset demo data". Add tests for these inputs.

**3. MEDIUM: pasted email text over 12,000 characters is cut silently.** Emails tab, paste 11,990 x "A" + newline + "IMPORTANT END OF MESSAGE" into a message: the end is gone, no warning.
- Cause: `saveDraft` slices to `MAX_BODY`; textarea in `draft-card.tsx` has no limit.
- Fix: `maxLength` plus a visible counter/warning; never slice a generated draft (that variant not run).

**4. MEDIUM: landing page intermittently throws React #418 (hydration) and flips dark to light.** Chromium: 2/30 loads live, 2/30 local production build; 2 more hits in 80 loads with OS dark, both ended light. Firefox 0/30, sign-in and share pages 0/30.
- Repro: load `/` about 100 times in fresh contexts, collect page errors.
- Likely cause (not proven): `AISettingsProvider` in the root layout reads `useDb()` and sets state during render. Fix: move the session watch under the app layout or into an effect; re-run 100 loads with 0 errors.

**5. MEDIUM: "Print or PDF" output is incomplete, and unreadable from dark theme.**
- Meeting page: the transcript prints only its visible part (770 of 1848 px, ends near line 10). Emails tab: every message is clipped (239 of about 400 px).
- Dark theme: action titles print black on near-black (background graphics on). With them off, light text on white is expected (not rendered).
- Fix in `globals.css` `@media print`: force light tokens; remove max-height/overflow on the transcript; print email bodies as full-height text, not fixed textareas.

**6. LOW: the typed AI key survives a provider switch.** Settings, My own AI key: enter a key with OpenAI, switch to Anthropic: same key stays and would be sent to Anthropic. Fix: clear `apiKey` in `setProvider` (`ai-settings.tsx`).

## Passed
- Clean clone (`NODE_ENV=development npm ci --include=dev`): lint, tsc, 73/73 unit, build (18 pages), `npm audit` 0 (also `--omit=dev`). Repo browser tests against live, Chromium + Firefox: 30 passed, 4 skipped.
- Security: strict headers and CSP live; no secrets in tracked files or git history; AI key not in localStorage, sessionStorage or cookies and cleared on sign-out (also other tab); hostile transcript injected nothing; CSV, Markdown and .ics escaped; share link shows text only, no transcript or emails; 3 malformed share links handled.
- Approvals: archive, undo of archive, reject then undo, reopen, edit then revert subject, second-tab archive and restore all end "pending"; archived cannot be approved or copied.
- Reset asks first (Settings and command palette). Coordinator edits but cannot approve; Viewer is read-only. Other damaged-data cases tried did not crash.
- 17 pages at 360 and 1280, light and dark: no sideways scroll; dialogs, drawer, menus fit at 360. Empty states and "Meeting not found" are clear.
- Lighthouse mobile: landing performance 85-89 (3 runs; one earlier run 66), LCP about 3.0 s; sign-in 91; accessibility, best practices, SEO 100. Signed-in pages not measured.
- `research/COMPETITORS.md`: 5 real linked non-India products, USD/EUR, honest gaps. README is honest about simulated parts, but "hand-written text is kept" is untrue until defects 1 and 3 are fixed.

## Design review (screenshots: `docs/design-review/qa2-*`, overview, meeting, approvals; 1280 and 360; light and dark)
- PASS. Identity: ticket cards, highlighter pink tied to transcript evidence, own mark; no emoji or filler. Type: self-hosted Familjen Grotesk, Figtree, Martian Mono with clear hierarchy. Spacing: consistent in both themes. Empty states: specific, with a way out. Motion: respects reduced motion. Copy: plain and specific; sample company labelled.
- Polish, not blocking: hero animations run 600-900 ms (bar says 150-250); some actions show "Needs your call" twice; checkboxes look unthemed in dark.

## Unverified
Own AI key against a real provider; WebKit/Safari (system libraries missing here); screen readers; real phone; paper print (print checked by browser emulation only); Lighthouse on signed-in pages.

---

# Earlier report (old single-page version)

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
