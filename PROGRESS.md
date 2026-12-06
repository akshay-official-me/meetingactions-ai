# PROGRESS: meetingactions-ai (roadmap demo #7)
Identity "Marker": fog/ink neutrals, pink highlighter marks evidence. Distinct from the other 8 demos.

## Done (2 Dec 2026)
- Multi-page upgrade (PRODUCT-UPGRADE Step 2): landing, demo sign-in, library, tracker, approvals, analytics, admin pages, share view.
- Data layer in src/lib (db, actions, derive, seed, share, export); storage key meetingactions:v2.
- Guard tests for the past defects (tests/guards.test.ts, e2e/guards.spec.ts).
- research/COMPETITORS.md; screenshots in docs/design-review/ (1-5; qa-* are old).

## Next
- QA 2 Dec: PASS on d674262 (QA.md). Its 3 lows are fixed (short-field paste refusal, per-field change stamp for undo, README); not yet re-tested by QA.
- Live BYOK with a real key (only mocked so far).

## Decisions
- Sign-in, roles, integrations, API keys and plans are simulated and labelled.
- Undo can remove an approval but never restore one; value and hand-written flag undo as one unit.
- Over-long text is refused whole, never cut. AI key provider is mounted under /app only.
- Share link holds the summary in the URL hash; no server.

## Gotchas
- e2e uses port 4540. `serve` ignores `_headers`.
- No python3 here. CI installs chromium and firefox.

## Redesign (6 Dec 2026, done)
- Brief: _qa/DESIGN-AUDIT-2026-12-06.md. Top tabs, no sidebar; meeting view = transcript beside actions with SVG connectors (src/components/app/record.tsx).
- Styled date picker "Thu 3 Dec" everywhere (date-picker.tsx); chips "Owner unclear"/"Date unclear"; approvals = list + one open letter.
- New landing with a live exhibit (src/components/exhibit.tsx); Team and Activity as sheets/timeline. Fonts: Funnel Display/Sans, Petrona, Azeret Mono.
- 360px pages: meeting 7818px to ~4585px, approvals 12732px to ~1931px.
- Tests: 100 unit, 46 e2e (4 skipped), all green. Shots: docs/design-review/redesign-*.png.
- e2e helpers pickDue / pickMeetingDate drive the calendar dialog.
