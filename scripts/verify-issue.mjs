// Verify a newsletter issue before it is rendered or sent.
//   node scripts/verify-issue.mjs newsletter/issues/<date>.json [--live]
// Rules
//   1. Shape: subject, preheader, title, anecdote (+ anecdoteFacts, never rendered), bluf, 2-4 exhibits, bill, keep, bury, mondayMove; prognosis optional.
//   2. Each exhibit cites a surveyed site (labId) and page number; its quote must appear verbatim in that page's saved text.
//      Optional exhibit.context lists more page numbers of the same site whose text the exhibit's prose may draw on.
//   3. Every price, percentage, count and hex colour in the prose (not the anecdote) must appear in the cited pages' text.
//   4. Exhibits must come from surveys captured within 45 days of the issue date (override: issue.allowOld = true).
//   5. Voice: no methodology, no AI tells, no em dashes (see newsletter/VOICE.md). The reader never sees how the issue was made.
//   6. --live: re-fetch each cited URL and confirm the quote is STILL on the live page. A quote that has gone is a stale example: drop it.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const file = process.argv[2]; const live = process.argv.includes('--live');
if (!file) { console.error('usage: verify-issue.mjs <issue.json> [--live]'); process.exit(2); }
const issue = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
const norm = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const stripC = (t) => t.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/([$€£])\s+(?=\d)/g, '$1');
const specifics = (t) => stripC(t).match(/[$€£]\d[\d]*(?:\.\d+)?[kmb]?\b|\d+(?:\.\d+)?(?:%|¢)|\d+\.\d+|\b\d{3,}\b|#[0-9a-f]{6}/g) ?? [];
const has = (corpus, tok) => new RegExp('(?<![\\d.])' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\d|\\.\\d*[1-9]|[kmb]\\b)').test(corpus); // whole-figure match: $9 must not match $99 or $9.50, but $15 may match $15.00 and $100 must not match $100K
const problems = []; const fail = (m) => problems.push(m);

const words = (t) => String(t ?? '').split(/\s+/).filter(Boolean).length;
if (!issue.title || issue.title.length < 5) fail('title missing');
if (!issue.subject || issue.subject.length < 5 || issue.subject.length > 50) fail('subject missing or longer than 50 characters (phones cut it off)');
if (!issue.preheader || issue.preheader.length < 30 || issue.preheader.length > 110) fail('preheader must be 30 to 110 characters');
if (words(issue.anecdote) < 50 || words(issue.anecdote) > 160) fail(`anecdote must be 50 to 160 words, has ${words(issue.anecdote)}`);
if (!Array.isArray(issue.anecdoteFacts)) fail('anecdoteFacts missing: list each real-world claim in the anecdote and why you are sure of it (empty list only if the scene is plainly hypothetical)');
if (!issue.headerPrompt || issue.headerPrompt.length < 40) fail('headerPrompt missing: one whimsical scene that sums up the issue, no text, no real brands or people');
for (const k of ['bluf', 'bill', 'keep', 'bury', 'mondayMove']) if (!issue[k] || String(issue[k]).length < 20) fail(`${k} missing or too short`);
const exs = issue.exhibits ?? [];
if (exs.length < 2 || exs.length > 4) fail(`needs 2 to 4 exhibits, has ${exs.length}`);

// Voice: the reader must never see methodology or the usual AI tells.
const banned = [/\bour (survey|dataset|research|data|analysis)\b/i, /\bin our\b/i, /\bcaptur(e|ed|es)\b/i, /\bsurvey(ed)?\b/i, /\bverif(y|ied)\b/i, /\bscrap(e|ed|ing)\b/i, /\bwe analy[sz]ed\b/i, /\bmethodolog/i, /\bdata ?set\b/i, /\btools? in\b/i,
  /\bleverag/i, /\bdelve/i, /\bboasts?\b/i, /\bunderscor/i, /\brobust\b/i, /\bseamless/i, /fast-paced/i, /worth noting/i, /this highlights/i, /game[- ]chang/i, /\bunlock/i, /navigat\w* the/i, /here's the thing/i, /\bthe result\?/i,
  /interpretation, not/i, /not a result/i, /not evidence/i, /—/];
const shown = { subject: issue.subject, preheader: issue.preheader, title: issue.title, anecdote: issue.anecdote, bluf: issue.bluf, bill: issue.bill, keep: issue.keep, bury: issue.bury, mondayMove: issue.mondayMove, prognosis: issue.prognosis ?? '', ...Object.fromEntries(exs.map((e, i) => [`exhibit${i + 1}.what`, e.what])) };
for (const [k, v] of Object.entries(shown)) for (const re of banned) { const m = String(v ?? '').match(re); if (m) fail(`${k}: reads like methodology or an AI tell ("${m[0]}"); rewrite it in the editor's voice`); }

// Sentence construction (newsletter/VOICE.md, "Sentence patterns that read as machine-written").
const tells = [[/\bmade \w+ enough (that|to)\b/i, 'appositive "made X enough that" tail'], [/,\s*so (soften|say|promote|move|fix|cut|drop|change|put|keep) (it|so|them)\b/i, 'imperative tag after a comma'], [/\bit's not [^.,;]+, it's\b/i, '"it\'s not X, it\'s Y"'], [/\bisn't an? [^.]{1,40}\.\s+it's an?\b/i, '"X isn\'t a Y. It\'s a Z."']];
const sentenceFields = Object.entries(shown).filter(([k]) => !['subject', 'title'].includes(k));
let dashes = 0, shortOnes = [];
for (const [k, v] of sentenceFields) {
  const text = String(v ?? '');
  dashes += (text.match(/ -- /g) ?? []).length;
  for (const [re, why] of tells) if (re.test(text)) fail(`${k}: ${why}; write it out as a full sentence with its reason`);
  const sents = (text.replace(/\n+/g, ' ').match(/[^.!?]+[.!?]+["”’)]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
  for (let n = 1; n < sents.length; n++) { const a = sents[n - 1].toLowerCase().split(/\s+/).slice(0, 2).join(' '), b = sents[n].toLowerCase().split(/\s+/).slice(0, 2).join(' '); if (a === b && a.split(' ').length === 2) fail(`${k}: two sentences in a row start "${sents[n].split(/\s+/).slice(0, 2).join(' ')}" (a parallel construction); merge them into one sentence`); }
  if (!['keep', 'bury'].includes(k)) for (const x of sents) { const w = x.replace(/["“”'‘’()]/g, '').split(/\s+/).filter(Boolean).length; if (w < 6) shortOnes.push(`${k}: "${x}"`); }
}
if (dashes > 1) fail(`${dashes} spaced double hyphens; use at most one per issue`);
if (shortOnes.length > 1) fail(`more than one sentence under six words (fragments read as machine-written): ${shortOnes.join(' | ')}`);

let corpus = '';
const liveJobs = [];
for (const [i, e] of exs.entries()) {
  const tag = `exhibit ${i + 1} (${e.labId})`;
  const tp = path.join(root, 'data/captures', String(e.labId), `page-${e.step}.txt`);
  const ep = path.join(root, 'data/experiences', `${e.labId}.json`);
  if (!fs.existsSync(tp) || !fs.existsSync(ep)) { fail(`${tag}: no saved page ${e.labId}/page-${e.step}`); continue; }
  const text = fs.readFileSync(tp, 'utf8'); corpus += ' ' + text;
  const exp = JSON.parse(fs.readFileSync(ep, 'utf8')); const step = exp.steps.find((s) => s.n === e.step);
  if (!e.quote || !norm(text).includes(norm(e.quote))) fail(`${tag}: quote not found verbatim on page ${e.step}: "${(e.quote ?? '').slice(0, 60)}"`);
  if (!e.what || e.what.length < 20) fail(`${tag}: "what" missing`);
  for (const n of e.context ?? []) { const cp = path.join(root, 'data/captures', String(e.labId), `page-${n}.txt`); if (fs.existsSync(cp)) corpus += ' ' + fs.readFileSync(cp, 'utf8'); else fail(`${tag}: context page ${n} not saved`); }
  const ageDays = (Date.parse(issue.date) - Date.parse(exp.capturedAt)) / 864e5;
  if (ageDays > 45 && !issue.allowOld) fail(`${tag}: survey is ${Math.round(ageDays)} days old (captured ${exp.capturedAt}); re-survey it or set allowOld with a reason`);
  if (live && step) liveJobs.push({ tag, url: step.url, quote: e.quote });
}
const cmap = stripC(corpus);
const prose = Object.fromEntries(Object.entries(shown).filter(([k]) => k !== 'anecdote'));
for (const [k, v] of Object.entries(prose)) for (const tok of specifics(String(v))) if (!has(cmap, tok)) fail(`${k} cites "${tok}", which is not on the cited pages: "${String(v).slice(0, 70)}"`);

if (live && liveJobs.length && !problems.length) {
  const { chromium } = await import('playwright');
  let browser;
  try { browser = await chromium.launch(); } catch {
    const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
    const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => /^chromium(_headless_shell)?-\d+$/.test(d)).sort().reverse() : [];
    for (const d of dirs) for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell']) { const p = `${base}/${d}/${rel}`; if (!browser && fs.existsSync(p)) browser = await chromium.launch({ executablePath: p }).catch(() => null); }
  }
  if (!browser) fail('--live: no browser available'); else {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    for (const j of liveJobs) {
      const page = await ctx.newPage();
      await page.goto(j.url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(3000);
      await page.evaluate(async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 9000); y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 100)); } }).catch(() => {});
      const body = await page.evaluate(() => document.body.innerText).catch(() => '');
      if (!norm(body).includes(norm(j.quote))) fail(`${j.tag}: STALE: the quote is no longer on the live page ${j.url}. Drop or replace this example.`);
      await page.close();
    }
    await browser.close();
  }
}
for (const p of problems) console.error('FAIL', p);
console.log(problems.length ? `${problems.length} problem(s): fix the issue, do not weaken the check` : `ok: issue ${issue.number ?? ''} verified${live ? ' (live pages re-checked)' : ''}`);
process.exit(problems.length ? 1 : 0);
