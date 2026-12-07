# MeetingActions AI

Paste a meeting transcript. Get decisions and action items, each with an owner, a due date and the transcript line it came from. Anything unclear waits for a person to decide. Follow-up emails wait behind a human approval. Nothing is ever sent.

Live: https://meetingactions-ai.pages.dev (one click opens a sample workspace; no account, no card)

**Source:** https://github.com/akshay-official-me/meetingactions-ai

![MeetingActions AI](docs/screenshot.png)

Built for an ops lead who leaves a weekly sync with a dozen "I'll look into it" lines and no record of who owes what. Competitor notes: `research/COMPETITORS.md`.

## What it does
- **A landing page that is a meeting.** Play nine minutes of sample talk, watch the minutes being written, answer "who?" and "which day?", move work between chairs and approve a follow-up.
- **Demo sign-in and first-run checklist.** Sample workspace for a fictional company, Calder & Finch Logistics (labelled sample).
- **Reading with evidence.** Each item cites a transcript line and quote, with a strength label. Items whose quote is not in the cited line are dropped.
- **Flags instead of guesses.** Vague owners and dates ("someone should", "next week") stay open until a person picks.
- **Meeting library.** Search, filters, sort, star, archive, bulk actions. Open items carry over across a series.
- **Action tracker and approvals.** One follow-up draft per owner. Changing the draft or the facts behind it withdraws the approval; restore, reopen and undo never hand it back. Hand-written text is kept until you choose to replace it.
- **Analytics and activity log** counted from the data in your browser.
- **Exports.** CSV, Markdown, calendar (.ics), print/PDF, unsent `.eml` after approval, and a read-only share link.
- **Keyboard.** Command palette (⌘K or Ctrl K), `g` then a letter to move between pages, `?` for help.
- Light and dark, down to 360px wide.

## Honest demo mode
The default reader is **rule-based**: pattern matching on common wording. It is not an AI model, misses unusual phrasing and says so.

**Bring your own key (OpenAI, Anthropic or Google).** The key stays in memory, is never saved, is cleared when the signed-in person changes, and is sent only to the provider you pick. The model may only return quotes; owners must be participants, dates are recomputed locally and unverifiable items are dropped. A failed request can be retried or handed to the rule-based reader.

**Simulated:** sign-in, team members and roles, integrations, API keys, plans and prices. There is no server, no payment and no real connection to any other tool. Roles shape the interface only; they are not security.

## Privacy
Data is stored in this browser's localStorage (`meetingactions:v2`) and can be reset from Settings after a confirmation. A share link carries the meeting summary inside the address itself, so anyone who has the link can read it and it cannot be revoked.

## Architecture
```mermaid
flowchart LR
  T[Transcript] --> R[Rule-based reader]
  T --> M[Optional model, your key]
  R --> V[Evidence check]
  M --> V
  V --> I[Items and flags]
  I --> H[Person decides]
  H --> D[Draft per owner]
  D --> A{Approval}
  A --> E[Copy or .eml, never sent]
  I --> X[CSV, Markdown, calendar, share link]
  I <--> L[(localStorage)]
```

## Stack
Next.js 16 static export, React 19, Tailwind 4, TypeScript, Vitest, Playwright, axe-core. Fonts self-hosted through next/font. Strict CSP in `public/_headers`. Hosted on Cloudflare Pages.

## Run
```
npm ci
npm run dev        # http://localhost:3000
npm run lint && npm test && npm run build
npm run e2e        # Chromium and Firefox
```

## Quality gates (7 Dec 2026)
Lint clean. 100 unit tests. Build OK. 50 browser tests pass under the live security headers, 4 skipped (the axe audit runs in Chromium only). The audit covers axe, 44px targets and sideways scroll at 360 and 1280, light and dark. `npm audit`: 0 vulnerabilities. Screenshots in `docs/design-review/` (`redesign-*` files show the current design; `qa-*` and numbered files show earlier versions).

## Not verified
- Bring-your-own-key against a real provider (mocked in tests).
- Safari/WebKit, screen readers, a real phone, paper or saved-PDF layout (print is checked by browser emulation).
- Lighthouse on signed-in pages, and on the landing page since its 7 Dec 2026 rebuild (the 2 Dec scores were for the old page).
- An independent QA re-test of the three low-severity fixes made after the `d674262` pass in `QA.md`.
- An intermittent landing-page hydration error was seen on 2 Dec 2026. Saved dark mode now survives a forced re-render, but the original error is hard to reproduce: re-check with `node scripts/hydration-check.mjs <url> 600 24`.
- The rule-based reader covers common wording only.

Built by Akshay Kumar, available for freelance work.

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/meetingactions-ai/actions). If all pass, the build is deployed to https://meetingactions-ai.pages.dev (Cloudflare Pages).
