# Survey batch procedure (runs every 5 hours on the owner's Mac, headless Claude Code)

You are surveying the next 10 sites in the Merchant Growth Lab queue. Work from the repo root. This run writes no brief and sends no email; the daily brief and the weekly newsletter draw on what it adds. Read `routine/daily-brief.md` once for the evaluation rules (its step 5 and "Do not" list apply here unchanged); everything below overrides its budget and steps.

## Budget (hard)
- Every site is a **lite** survey: `node capture/capture.mjs <id> --lite` (about 6 pages, no model tokens).
- Read each site with `node scripts/digest.mjs <id> 800`; open at most one page more fully (`node scripts/digest.mjs <id> 2500 <step>`), usually pricing.
- View **no images** unless a site's text is too thin to evaluate, and then at most 1 montage for that site and 3 in the whole run.
- One capture retry per site at most. Stop early, commit what is done, and say so in the final line if you hit a rate-limit or usage warning.

## Steps
1. **Setup.** `node scripts/preflight.mjs`. If it exits non-zero, print `SURVEY BATCH FAILED: <problems>` and stop.
2. **Pick.** `node scripts/next-batch.mjs 9`. The 10 ids are `featured` plus `batch`. If `featured` is null, print `SURVEY BATCH: queue empty` and stop.
3. **Capture.** Run each id with `--lite`. If an id ends `blocked` or has fewer than 4 pages, run `node scripts/mark-blocked.mjs <id> "<reason>"` and move on. Never work around bot checks, logins, paywalls or robots.txt. Logged-out public pages only; never create accounts, enter personal data or buy anything.
4. **Evaluate.** For each captured id, write `data/evaluations/<id>.json` exactly as `routine/daily-brief.md` step 5 describes for lite surveys (dossier sections optional, `confidence: "low"`, unevidenced scores `null`, claims quoted exactly), then `node scripts/apply-evaluation.mjs <id>`. Write for a product manager who wants to know what the company sells, to whom, at what price, and how it gets a small business from interest to signup. Say what a product manager or marketer could copy or avoid from this site, and why. Page-to-page inconsistencies are only worth a line when they show a pattern other companies share (see `data/patterns.json`); never lead with them.
5. **Validate.** `npm run validate`. Fix any figure or quote against `data/captures/<id>/page-N.txt`; if a site still cannot pass, revert it to `status: "captured"` and leave it out of the commit message's count. Then `npm run site:build`; it must pass.
6. **Log and publish.** Append one line to `data/cost-log.json`: `{"date", "run": "survey-batch", "imagesViewed", "retries", "batchSize", "evaluated", "blocked", "partial"}`. Then `git add -A && git commit -m "Survey batch <date>: <n> evaluated, <m> blocked"`, `git pull --rebase` and `git push origin main`. If the rebase conflicts in `data/corpus.json` or `data/cost-log.json`, keep both sides' entries (statuses from this run win for this run's ids), continue the rebase and push. One retry.
7. **Report.** Print exactly one final line: `SURVEY BATCH: <n> evaluated, <m> blocked, <r> left in queue: <ids evaluated>`.

## Do not
- Do not change the rubric, schemas, site code, capture script, corpus order, or any procedure file.
- Do not edit other sites' data, and do not write a brief or send any message.
