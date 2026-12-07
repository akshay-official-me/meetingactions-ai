# PROGRESS: meetingactions-ai (roadmap demo #7)
Identity "Marker": fog/ink neutrals, pink highlighter marks evidence. Distinct from the other 8 demos.

## Done (2 Dec 2026)
- Multi-page upgrade (PRODUCT-UPGRADE Step 2): landing, demo sign-in, library, tracker, approvals, analytics, admin pages, share view.
- Data layer in src/lib (db, actions, derive, seed, share, export); storage key meetingactions:v2. Guard tests (tests/guards.test.ts, e2e/guards.spec.ts).
- research/COMPETITORS.md; screenshots in docs/design-review/ (1-5; qa-* are old).

## Next
- QA re-score of fix round 1.
- QA 2 Dec: PASS on d674262 (QA.md). Its 3 lows are fixed (short-field paste refusal, per-field change stamp for undo, README); not yet re-tested by QA.
- Live BYOK with a real key (only mocked so far).

## Decisions
- Sign-in, roles, integrations, API keys and plans are simulated and labelled.
- Undo can remove an approval but never restore one; value and hand-written flag undo as one unit.
- Over-long text is refused whole, never cut. AI key provider is mounted under /app only.
- Share link holds the summary in the URL hash; no server.

## Gotchas
- e2e uses port 4540. `serve` ignores `_headers`.
- No python3 here. CI installs chromium and firefox. Fonts: Funnel Display/Sans, Petrona, Azeret Mono.

## Redesign (6 Dec) and QA fix round 1 (7 Dec 2026)
- Brief: _qa/DESIGN-AUDIT-2026-12-06.md; QA list: _qa/DESIGN-REVIEW-redesign.md (3bbabae scored 7.5).
- Meeting/desk: pinned self-scrolling transcript, one-line action rows, one open at a time, one SVG thread (record.tsx, item-card.tsx).
- Analytics: one colour per status everywhere (done green, on track ink, due soon grey, your call amber, overdue pink).
- Landing follows a meeting (src/components/landing/): play it, the table, the drafts, any other business.
- Tests: 100 unit, 46 e2e (4 skipped). Shots: docs/design-review/redesign-*.png.
- e2e helpers: openItem(row) before editing a card; pickDue / pickMeetingDate drive the calendar.
