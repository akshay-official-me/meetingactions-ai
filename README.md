# MeetingActions AI

Paste a meeting transcript. Get the decisions and action items, each with an owner, a due date and the exact transcript line it came from. Anything unclear is flagged for a person to decide, never guessed. Follow-up emails wait behind a human approval gate. Nothing is ever sent.

![MeetingActions AI](docs/screenshot.png)

Built for an ops lead who leaves a weekly sync with a dozen "I'll look into it" lines and no record of who owes what.

## What it does
- **Evidence for every item.** Each decision and action links to the transcript line and quote it came from. Items whose quote is not in the cited line are dropped.
- **Flags instead of guesses.** "Someone should...", "next week", "soon" and unanswered "can you...?" requests stay open until a person picks an owner or a date.
- **Approval gate.** One follow-up draft per owner. Editing a draft or changing an item voids its approval. Approved drafts download as `.eml` files marked unsent. The app has no send path.
- **Audit log.** Extraction, edits, approvals, exports and deletes are recorded.
- **Safe exports.** CSV neutralises formula starters (`= + - @`, tab, CR, fullwidth variants, `|`, `%`). Markdown is escaped. `.eml` strips header injection.
- **30-second sample.** A fictional "Calder & Finch Logistics" weekly ops sync (labelled sample).

## Honest demo mode
The default engine is **rule-based**: pattern matching on common wording (decision phrases, "I'll...", "Name will...", "can you...?" plus an accepting reply, "Action:" lines). It has no model, misses unusual phrasing and says so in the UI. Dates are resolved by our own code relative to the meeting date; weekday readings are shown as notes.

**Bring your own key (OpenAI, Anthropic or Google).** The key lives in memory only, is never saved, and is sent only to the provider you pick. The model may only return quotes; owners must be participants, dates are recomputed locally, and unverifiable items are dropped. If the request fails, the app falls back to rules and shows the reason.

## Privacy
Everything runs in the browser. The workspace is stored in localStorage (`meetingactions.workspace.v1`) and can be wiped with "Delete all saved data". There is no backend. API keys are never persisted.

## Architecture
```mermaid
flowchart LR
  T[Transcript] --> P[parseTranscript]
  P --> R[Rules engine]
  P --> M[Optional BYOK model]
  R --> V[Evidence check]
  M --> V
  V --> I[Items + flags]
  I --> H[Person resolves flags]
  H --> D[Drafts per owner]
  D --> A{Human approval}
  A --> E[.eml download, never sent]
  I --> X[CSV / Markdown export]
```

## Stack
Next.js 16 static export, React 19, Tailwind 4, TypeScript, Vitest, Playwright, axe-core. Self-hosted fonts via next/font. Strict CSP in `public/_headers`. No runtime dependencies on third-party services.

## Run
```
npm ci
npm run dev        # http://localhost:3000
npm run lint && npm test && npm run build
npx playwright test
```

## Quality gates (last run)
Lint clean. 38 unit tests. Build OK. E2E 16 passed (Chromium, Firefox). axe 0 violations and 44px targets at 360 and 1280, light and dark. Screenshots in `docs/design-review/`.

## Not verified
- BYOK against live providers (tested with mocked routes only).
- Safari/WebKit; axe on Firefox.
- CSP on a real host (verified by injecting the header locally, 0 violations).
- Lighthouse.
- Rule-based extraction covers common wording only.

Built by Akshay Kumar, available for freelance work.
