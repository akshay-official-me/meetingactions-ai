# PROGRESS: meetingactions-ai (roadmap demo #7)
Identity "Marker": fog/ink neutrals, pink highlighter marks evidence. Distinct from the other 8 demos.

## Done
- Rules engine, dates, evidence gate, drafts + approval hash, audit, CSV/MD/.eml safe exports, BYOK (memory only).
- Gates green: lint, 38 unit, build, e2e 16 pass/4 skip (axe is Chromium-only), axe 0, 44px, 360+1280, light+dark.
- Screenshots in docs/design-review/ (home, actions, evidence, emails).
- Committed locally. Not pushed, not deployed.

## Next
- QA design review + security pass; then push and deploy on Tech Lead's go.
- Try live BYOK with a real key (only mocked so far).

## Blockers
None.

## Gotchas
- e2e uses port 4540. `serve` ignores `_headers`, so CSP was checked by injecting the header in Playwright.
- Start servers with setsid nohup; never put pkill in a multi-step command.
