# Offer Autopsy (newsletter, review period)

Weekly, for PMs and online marketers who follow where commerce offers are heading. Each issue: a real-world opening story, the bottom line, two to four companies as exhibits, what it costs the buyer, what to keep and bury, and one move to make on Monday. Voice: `VOICE.md`.

- Procedure: `routine/weekly-newsletter.md` (a Monday cloud routine).
- Issues: `newsletter/issues/<date>.json` is the source; `.html` is what was emailed; `.md` is the same text.
- Honesty checks: `scripts/verify-issue.mjs` (quotes verbatim, figures on the cited pages, surveys under 45 days old, quotes still on the live page, no methodology or AI tells in the copy) and `scripts/render-issue.mjs` (links and company names come from the survey files; readers never see the checking).
- Pricing data (not shown in issues for now): `newsletter/pricewatch/` (16 pricing pages from the Lab's surveyed sites; weekly snapshots and diffs, using scripts/pricewatch.mjs, a vendored copy of the pricewatch plugin from github.com/mikeorme/teardown-engine).
- Status: drafts go to one mailbox only. No subscribers, no sending platform.
