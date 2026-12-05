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

## Redesign (paused 6 Dec 2026, no source edits yet)
- Brief: _qa/DESIGN-AUDIT-2026-12-06.md. Done = new design live, green CI, new screenshots in /data/brand/demo-screens/.
- Plan: top tabs, no sidebar; /app/ opens transcript beside actions with SVG connectors; compact rows, inline owner/date, date picker "Thu 3 Dec".
- Plan: chips "Owner unclear"/"Date unclear" once; approvals = list + one open draft; setup pill, no greeting or stat row; new landing, new body font.
- e2e depends on h1 /Hello/, nav "Meeting sections", li[id^=it-], Owner/Due labels: keep or update deliberately.
- Push blocked: GitHub token file missing; get it with request_credential (file), never print it.
