# Weekly newsletter procedure: "Offer Autopsy" (runs Monday, cloud session)

You are producing one issue of **Offer Autopsy**, a weekly newsletter for product managers and online marketers who want to understand where commerce and marketing offers are heading. It is in a **review period**: every issue goes to **one mailbox only** and nobody else.

## Hard rules
1. The only permitted recipient is the owner's address given in the routine prompt (it is deliberately not written in this public repo). If the prompt gives no address, send nothing and stop. Never add cc, bcc or any other address. Subject always starts with `[Draft]`.
2. Every figure and quote must trace to a saved page, and every fact in the anecdote must be true. `scripts/verify-issue.mjs` enforces the checkable parts; never weaken it, never edit captured text. The reader never sees any of this checking.
3. Do not write about the owner's employer (GoDaddy) or use any non-public material. Public pages only.
4. Be efficient: use scripts, do not view images, do not re-survey sites unless a verify step says an exhibit is stale.
5. If something blocks you (preflight fails, no good story, verification keeps failing after 3 attempts), send ONE short plain note to the same mailbox saying what blocked the issue, then stop. Do not send a weak issue.

## Steps
1. **Setup.** `npm ci`, then `node scripts/preflight.mjs` (stop per rule 5 if it fails). If a file `newsletter/issues/<date within the last 5 days>.json` already exists, stop: this week's issue was already made. (Exception: if the task prompt says TEST RUN, skip this check.) Today's date is the America/Denver date.
2. **Read `newsletter/VOICE.md`.** It is how the editor writes. Every word the reader sees must sound like that, not like a report.
3. **Choose the story.** Read `newsletter/issues/*.json` so you do not repeat a topic or lead company. Scan `data/evaluations/*.json` (pricing, merchandising, positioning, signupPath) and the saved pages in `data/captures/<site>/page-N.txt`. Look for something that **happens to a buyer**: a price that changes between the headline and the invoice, a "free" with a catch, a badge on a plan you can't buy, a button that leads to a sales call. Start from the customer impact, then find 2 to 4 companies that show it. The strongest exhibit goes first. Use surveys captured within the last 45 days (check `capturedAt` in `data/experiences/<id>.json`; if too old, re-survey that one site with `node capture/capture.mjs <id> --lite`).
4. **Write `newsletter/issues/<date>.json`.** Number = last issue's number + 1. **Never overwrite an existing issue file**: if `<date>.json` already exists (only possible in a TEST RUN), use the last issue's date plus one day.
   ```json
   { "number": N, "date": "YYYY-MM-DD",
     "subject": "Under 40 characters. A hook, not a summary. (The renderer adds [Draft].)",
     "preheader": "40 to 100 characters of email preview text that pays off the subject without repeating it.",
     "title": "A human, descriptive headline that says what happens. Not a slogan, not a topic label.",
     "anecdote": "60 to 130 words, one to three short paragraphs separated by a blank line. A true, well-known story from history, sports, music, film, food or retail, or a plainly hypothetical everyday scene, that makes the reader feel the problem before any pricing page appears. End with a short turn to the subject. Never invent a fact, number, quote or person.",
     "anecdoteFacts": ["Each real-world claim in the anecdote and the well-known source you are sure of. Never shown to readers. If a detail is shaky, make the anecdote vaguer rather than more precise."],
     "bluf": "Two or three sentences: what this does to the buyer, who does it, and what to do about it.",
     "exhibits": [ { "labId": "<corpus id>", "step": <page number>, "context": [<optional other page numbers of the same site the prose draws on>], "quote": "exact words copied from that page, the wording that IS the point", "what": "Two to four sentences: what the buyer sees, then what it does to them. One dry aside is welcome." } ],
     "bill": "What it costs: the buyer (surprise, extra steps, a sales call) and the business (tickets, refunds, churn, lost self-serve sales). Guesses sound like guesses: 'my guess is'.",
     "keep": "One line: the move worth copying.",
     "bury": "One line: the move to stop making.",
     "mondayMove": "One or two sentences a PM could do this week: the change, the number to watch, when to roll it back.",
     "prognosis": "Optional. One or two sentences on where this is heading, in the editor's voice. Leave it out if there is nothing sharp to say." }
   ```
   Target 350 to 450 words in total, readable on a phone in two minutes. Vary sentence length. Dry humor in asides; aim it at the pattern, never at a company, and never twist a quote into a joke. Do not compute or round figures: use what the pages show. Never state a company's reason as fact ("reads like", "my guess is").
   **Banned in anything the reader sees:** any description of how the issue was made (surveys, captures, sources, checks, dates, "our data", "tools in"), capture dates, citations, disclaimers such as "(interpretation)", a footer, and the AI tells listed in `newsletter/VOICE.md`. The verifier rejects them.
5. **Verify.** `node scripts/verify-issue.mjs newsletter/issues/<date>.json --live`. Fix the **issue**, never the check. A STALE failure means the live page changed: drop or replace that exhibit. Max 3 attempts, then rule 5.
6. **Render and send.** `node scripts/render-issue.mjs newsletter/issues/<date>.json` writes `<date>.html` and `.md` and prints a `SUBJECT:` line. Send the HTML with the Gmail `send_message` tool: `to:` the owner's address from the routine prompt, that subject, `htmlBody` = the file contents, `body` = the preheader text. Nobody else.
7. **Commit and push to main:** the issue files only. Do not commit `node_modules`. Commit message `Offer Autopsy No. N: <title>`. Pull --rebase first, since the daily routine also pushes to this repo.
8. **Notify once** with a short push notification: "Offer Autopsy No. N draft is in your inbox: <title>".

## After a review period
Subscribers, a sending platform, unsubscribe handling and a physical address are NOT set up. Do not send to anyone but the mailbox above until the owner changes this file.
