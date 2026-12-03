# Weekly newsletter procedure: "Offer Autopsy" (runs Monday on the owner's Mac, headless Claude Code)

You are producing one issue of **Offer Autopsy**, a weekly newsletter for product managers and online marketers who want to understand where commerce and marketing offers are heading. It is in a **review period**: every issue goes to **one mailbox only** and nobody else.

## Hard rules
1. The only permitted recipient is the owner's address given in the prompt (it is deliberately not written in this public repo). If the prompt gives no address, send nothing and stop. Never add cc, bcc or any other address. Subject always starts with `[Draft]`.
2. Every figure and quote must trace to a saved page, and every fact in the anecdote must be true. `scripts/verify-issue.mjs` enforces the checkable parts; never weaken it, never edit captured text. The reader never sees any of this checking.
3. Do not write about the owner's employer (GoDaddy) or use any non-public material. Public pages only.
4. Be efficient: use scripts, do not view images, do not re-survey sites unless a verify step says an exhibit is stale.
5. If something blocks you (preflight fails, no good story, verification keeps failing after 3 attempts), send ONE short plain note to the same mailbox saying what blocked the issue, then stop. Do not send a weak issue.

## Steps
1. **Setup.** `npm ci`, then `node scripts/preflight.mjs` (stop per rule 5 if it fails). If an issue file dated today or yesterday already exists in `newsletter/issues/`, stop: this week's issue was already made. Today's date is the America/Denver date. **TEST RUN** (if the prompt says so): skip that check, and never commit or push anything.
2. **Read `newsletter/VOICE.md`.** It is how the editor writes. Every word the reader sees must sound like that, not like a report.
3. **Choose the story.** Read `newsletter/issues/*.json` so you do not repeat a topic or lead company. Scan `data/evaluations/*.json` (pricing, merchandising, positioning, signupPath) and the saved pages in `data/captures/<site>/page-N.txt`. Look for something that **happens to a buyer**: a price that changes between the headline and the invoice, a "free" with a catch, a badge on a plan you can't buy, a button that leads to a sales call. Start from the customer impact, then find 2 to 4 companies that show it. The strongest exhibit goes first. Use surveys captured within the last 45 days (check `capturedAt` in `data/experiences/<id>.json`; if too old, re-survey that one site with `node capture/capture.mjs <id> --lite`).
4. **Write `newsletter/issues/<date>.json`.** Number = last issue's number + 1. **Never overwrite an existing issue file**: if `<date>.json` already exists (only possible in a TEST RUN), use the last issue's date plus one day.
   ```json
   { "number": N, "date": "YYYY-MM-DD",
     "subject": "Under 40 characters. A hook, not a summary. (The renderer adds [Draft].)",
     "preheader": "40 to 100 characters of email preview text that pays off the subject without repeating it.",
     "title": "A human, descriptive headline that says what happens. Not a slogan, not a topic label.",
     "headerPrompt": "One odd but exact arrangement of ordinary, inanimate objects that sums up the issue (see Header illustrations in VOICE.md). No faces, eyes or limbs on objects, no characters or mascots, no text, real brands, logos or people. Describe the objects and their arrangement only; the script picks the medium from the issue number.",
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
6. **Images.** `node scripts/newsletter-art.mjs header newsletter/issues/<date>.json` (the header illustration, via Codex's image tool on this Mac) and `node scripts/newsletter-art.mjs shots newsletter/issues/<date>.json` (one screenshot per exhibit). If the header fails twice, rule 5. If a shot fails, the live page changed: go back to step 5.
7. **Render and send.** `node scripts/render-issue.mjs newsletter/issues/<date>.json` writes `<date>.html` and `.md` (web copy), `<date>.email.html` and `<date>.attachments.json`, and prints a `SUBJECT:` line. Send with the Gmail `send_message` tool: `to:` the owner's address from the prompt, that subject, `htmlBody` = the contents of `<date>.email.html`, `body` = the preheader text, and `attachments` = the array in `<date>.attachments.json`, copied exactly and in order (Gmail drops images that are not attached). Nobody else.
8. **Commit and push** (not in a TEST RUN). Pull --rebase first (the daily routine also pushes). Commit the issue `.json`, `.html`, `.md` and `site/public/newsletter/<date>/`, message `Offer Autopsy No. N: <title>`. Never commit `.email.html`, `.attachments.json` or `node_modules`.
9. **Finish** by printing one line: `Offer Autopsy No. N draft sent: <title>` (the launcher turns it into a Mac notification).

## After a review period
Subscribers, a sending platform, unsubscribe handling and a physical address are NOT set up. Do not send to anyone but the mailbox above until the owner changes this file.
