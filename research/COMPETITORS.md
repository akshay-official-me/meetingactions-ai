# Competitor research: MeetingActions AI

Public pages only, read 2 Dec 2026. Market: teams outside India (US, UK, EU, Canada, Australia). Prices are USD per user per month unless noted; "official" means read from the vendor's own page that day, "reported" means third-party pages that may be stale.

## Products

| Product | Core workflow | Onboarding / UX | Pricing | Praise | Complaints / limits |
|---|---|---|---|---|---|
| [Otter.ai](https://otter.ai/pricing) | Bot joins calls, transcript, summary, takeaways panel with assignees | Free start; bot joins Zoom, Teams, Meet | official: free (300 min/month, 3 lifetime imports), Pro $8.33 annual / $16.99 monthly, Business $19.99 / $30 | transcripts, meeting integrations ([Capterra](https://www.capterra.com/p/202799/Otter/)) | users ask for stronger action-item detection; some settings unintuitive |
| [Fireflies.ai](https://fireflies.ai/pricing) | Notetaker bot, summaries, tasks, search, CRM sync | Google or Outlook sign-in only; bot joins calls | reported ([Dupple](https://dupple.com/learn/fireflies-ai-pricing)): free, Pro $10 annual / $18, Business $19 / $29, Enterprise $39 | wide integrations | separate AI credits, plan limits, auto-renewal |
| [Fathom](https://fathom.ai) | Records calls, summaries, action items, CRM sync | Bot joins calls | reported ([Sonix](https://sonix.ai/resources/fathom-pricing/), [Lindy](https://www.lindy.ai/blog/fathom-pricing)); official page did not load. Sources disagree: Premium about $15 to $20 | good value for one person | free AI summaries capped; bot sometimes misses or multiplies; weak team features on lower tiers |
| [Fellow](https://fellow.ai/pricing) | Agendas, notes, action items with due dates and assignees, follow-through | Free start without card; bot or desktop recording | official: free (5 AI notes, lifetime), Team $7 annual / $11, Business $15 / $23, Enterprise $25 | action-item tracking ([G2](https://www.g2.com/products/fellow/reviews)) | action-item management called cumbersome by some reviewers; cost grows with team |
| [tl;dv](https://tldv.io/app/pricing/) | Records, timestamped notes, summaries, action items, CRM sync on higher tier | Bot joins Zoom, Meet, Teams | official (EUR): free, Pro €18 annual / €29, Business €29 / €39 | timestamps back to the recording | users report editing out suggestions wrongly flagged as actions; free-tier limits ([review](https://www.bluedothq.com/blog/tldv-review)) |

## Feature matrix

| Feature | Otter | Fireflies | Fathom | Fellow | tl;dv | Ours (this upgrade) |
|---|---|---|---|---|---|---|
| Records and transcribes calls | yes | yes | yes | yes | yes | **no**: paste or upload text |
| Action items with owner | yes | yes | yes | yes | yes | yes |
| Due dates read from speech | partial | partial | partial | yes (paid) | partial | yes, by local date code |
| Quote and line shown on every item | partial | partial | partial | partial | timestamps | **yes, required** |
| Vague owner or date held for a person | not seen | not seen | not seen | not seen | not seen | **yes** |
| Cross-meeting action tracker | yes | yes | partial | yes | partial | yes, with bulk actions |
| Follow-up email behind an approval gate | not seen | not seen | not seen | not seen | not seen | **yes, voided by any change** |
| Library, search, filters | yes | yes | yes | yes | yes | yes |
| Analytics | yes | yes | yes | yes | yes | yes, from your own data |
| Integrations | many | many | many | many | many | simulated, labelled; real CSV, Markdown, .ics, .eml |
| Works with no account and no bot in the call | no | no | no | no | no | yes |

"Not seen" means the pages read did not show it, not proof it is absent.

## What we copy (as ideas, not text or layouts)
- A cross-meeting tracker with owner, due and status filters and bulk edits (Fellow).
- Open items from earlier meetings in the same series shown on the new one (Fellow follow-through).
- Click from an item to the moment it was said (tl;dv timestamps).
- Overview that leads with what needs attention; searchable library (Otter, Fireflies).

## Where we aim to be better
1. **Proof, not paraphrase:** no item without a verbatim quote from a numbered line; model output that fails the check is dropped.
2. **No guessing:** vague owners and dates stay open until a person decides, which targets the "suggestion turned into a task" complaint.
3. **Nothing leaves without a fresh approval:** any change, archive or restore withdraws it. No bot joins the call, and the demo keeps the transcript in the browser.

## Honest gaps
No recording, transcription, calendar sync, real integrations or server accounts. A real team product needs all of them.
