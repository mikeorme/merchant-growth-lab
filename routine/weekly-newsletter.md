# Weekly newsletter procedure: "Offer Autopsy" (runs Monday, cloud session)

You are producing one issue of **Offer Autopsy**, a weekly newsletter for product managers and online marketers who want to understand where commerce and marketing offers are heading. It is in a **review period**: every issue goes to **one mailbox only** and nobody else.

## Hard rules
1. The only permitted recipient is the owner's address given in the routine prompt (it is deliberately not written in this public repo). If the prompt gives no address, send nothing and stop. Never add cc, bcc or any other address. Subject always starts with `[Draft]`.
2. Every figure and quote must trace to a saved page. `scripts/verify-issue.mjs` enforces it; never weaken it, never edit captured text.
3. Do not write about the owner's employer (GoDaddy) or use any non-public material. Public pages only.
4. Be efficient: use scripts, do not view images, do not re-survey sites unless a verify step says an example is stale.
5. If something blocks you (preflight fails, no good pattern, verification keeps failing after 3 attempts), send ONE short plain note to the same mailbox saying what blocked the issue, then stop. Do not send a weak issue.

## Steps
1. **Setup.** `npm ci`, then `node scripts/preflight.mjs` (stop per rule 5 if it fails). If a file `newsletter/issues/<date within the last 5 days>.json` already exists, stop: this week's issue was already made. (Exception: if the task prompt says TEST RUN, skip this check.) Today's date is the America/Denver date.
2. **Price & Promise Changes (Pricing Watch).**
   ```bash
   node scripts/pricewatch.mjs check --dir newsletter/pricewatch
   ```
   Read `newsletter/pricewatch/reports/<UTC date>/changes.json`. For each page with significance `major` or `minor` (not baseline, error or copy-only), write `<id>.commentary.json` in the same folder: `{"headline": "...", "items": [{"observation": "...", "soWhat": "..."}]}`. One to three items, observation = only what the diff shows ("from $349 to $399", never "a $50 rise"), soWhat = labelled interpretation ("reads as", "may"). A price change is a fact; the reason is a hypothesis. Then `node scripts/pricewatch.mjs verify --dir newsletter/pricewatch` until it passes. Note the changes folder is named with the **UTC date**; the issue's `date` must use the **same date** so the renderer finds it (use the UTC date for both).
   First week or a page that just got a baseline is normal: the renderer says so.
3. **Choose the pattern.** Read `newsletter/issues/*.json` (past patterns and sites) so you do not repeat one. Scan `data/evaluations/*.json` (pricing, merchandising, positioning sections) and the saved pages in `data/captures/<site>/page-N.txt`. Good patterns, in order of preference:
   - one site saying the same thing two ways (headline vs fine print, card price vs footnote, trial wording, a "free" that has a catch);
   - one tactic several sites share (a tagged middle plan, an annual toggle, a worked cost example, a calculator, a migration promise) with how each one words it;
   - a notable difference in how similar products present the same offer.
   Choose a pattern a PM or marketer could act on. Use 2 to 4 examples, from surveys captured within the last 45 days (check `capturedAt` in `data/experiences/<id>.json`; if too old, re-survey that one site with `node capture/capture.mjs <id> --lite` and re-apply nothing else).
4. **Write `newsletter/issues/<date>.json`.** Number = last issue's number + 1. **Never overwrite an existing issue file**: if `<date>.json` already exists (only possible in a TEST RUN), use the last issue's date plus one day instead.
   ```json
   { "number": N, "date": "YYYY-MM-DD",
     "title": "Short, concrete, no hype",
     "pattern": "2-3 sentences: the pattern and why a reader should care.",
     "examples": [ { "labId": "<corpus id>", "step": <page number>, "quote": "exact words copied from that page", "what": "one or two plain sentences on what the page does" } ],
     "stealThis": "One concrete thing to copy or avoid.",
     "test": { "change": "...", "primaryMetric": "...", "guardrail": "...", "decisionRule": "..." },
     "trend": "2-3 sentences on where this points for the market. Interpretation, labelled as such by the template." }
   ```
   Voice: plain, specific, dry; a human reader skimming on a phone. Concrete nouns and real numbers from the pages. No "leverage", "delve", "boasts", "underscore", "in today's fast-paced world", no hype, no em dashes (use a spaced double hyphen if a dash is needed). Do not compute or round figures: quote what the page shows. Page numbers in `step` are the number in the filename `page-N.txt`. Never state a reason for a company's choice as fact.
5. **Verify.** `node scripts/verify-issue.mjs newsletter/issues/<date>.json --live`. Fix the **issue**, never the check. A STALE failure means the live page changed: drop or replace that example. Max 3 attempts, then rule 5.
6. **Render and send.** `node scripts/render-issue.mjs newsletter/issues/<date>.json` writes `<date>.html` and `.md` and prints a `SUBJECT:` line. Send the HTML with the Gmail `send_message` tool: `to:` the owner's address from the routine prompt, that subject, `htmlBody` = the file contents, `body` = one plain sentence pointing to the HTML. Nobody else.
7. **Commit and push to main:** the issue files and `newsletter/pricewatch/` (snapshots, reports). Do not commit `node_modules`. Commit message `Offer Autopsy No. N: <title>`. Pull --rebase first, since the daily routine also pushes to this repo.
8. **Notify once** with a short push notification: "Offer Autopsy No. N draft is in your inbox: <title>".

## After a review period
Subscribers, a sending platform, unsubscribe handling and a physical address are NOT set up. Do not send to anyone but the mailbox above until the owner changes this file.
