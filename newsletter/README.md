# Offer Autopsy (newsletter, review period)

Weekly, for PMs and online marketers who follow where commerce offers are heading. One pattern, real examples with the exact words and numbers, something to steal, a test to run, and a short "Price & Promise Changes" block from Pricing Watch.

- Procedure: `routine/weekly-newsletter.md` (a Monday cloud routine).
- Issues: `newsletter/issues/<date>.json` is the source; `.html` is what was emailed; `.md` is the same text.
- Honesty checks: `scripts/verify-issue.mjs` (quotes verbatim, figures on the cited pages, surveys under 45 days old, quotes still on the live page) and `scripts/render-issue.mjs` (links and capture dates come from the survey files).
- Pricing data: `newsletter/pricewatch/` (16 pricing pages from the Lab's surveyed sites; weekly snapshots and diffs, using scripts/pricewatch.mjs, a vendored copy of the pricewatch plugin from github.com/mikeorme/teardown-engine).
- Status: drafts go to one mailbox only. No subscribers, no sending platform.
