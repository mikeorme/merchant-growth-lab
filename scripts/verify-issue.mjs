// Verify a newsletter issue before it is rendered or sent.
//   node scripts/verify-issue.mjs newsletter/issues/<date>.json [--live]
// Rules
//   1. Shape: title, pattern, 2-4 examples, stealThis, test{change,primaryMetric,guardrail,decisionRule}, trend.
//   2. Each example cites a surveyed site (labId) and page number; its quote must appear verbatim in that page's saved text.
//   3. Every price, percentage, count and hex colour in the prose (not test.decisionRule) must appear in the cited pages' text.
//   4. Examples must come from surveys captured within 45 days of the issue date (override: issue.allowOld = true, and say why in the text).
//   5. --live: re-fetch each cited URL and confirm the quote is STILL on the live page. A quote that has gone is a stale example: drop it.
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

if (!issue.title || issue.title.length < 5) fail('title missing');
for (const k of ['pattern', 'stealThis', 'trend']) if (!issue[k] || String(issue[k]).length < 20) fail(`${k} missing or too short`);
for (const k of ['change', 'primaryMetric', 'guardrail', 'decisionRule']) if (!issue.test?.[k]) fail(`test.${k} missing`);
const exs = issue.examples ?? [];
if (exs.length < 2 || exs.length > 4) fail(`needs 2 to 4 examples, has ${exs.length}`);

let corpus = '';
const liveJobs = [];
for (const [i, e] of exs.entries()) {
  const tag = `example ${i + 1} (${e.labId})`;
  const tp = path.join(root, 'data/captures', String(e.labId), `page-${e.step}.txt`);
  const ep = path.join(root, 'data/experiences', `${e.labId}.json`);
  if (!fs.existsSync(tp) || !fs.existsSync(ep)) { fail(`${tag}: no saved page ${e.labId}/page-${e.step}`); continue; }
  const text = fs.readFileSync(tp, 'utf8'); corpus += ' ' + text;
  const exp = JSON.parse(fs.readFileSync(ep, 'utf8')); const step = exp.steps.find((s) => s.n === e.step);
  if (!e.quote || !norm(text).includes(norm(e.quote))) fail(`${tag}: quote not found verbatim on page ${e.step}: "${(e.quote ?? '').slice(0, 60)}"`);
  if (!e.what || e.what.length < 20) fail(`${tag}: "what" missing`);
  const ageDays = (Date.parse(issue.date) - Date.parse(exp.capturedAt)) / 864e5;
  if (ageDays > 45 && !issue.allowOld) fail(`${tag}: survey is ${Math.round(ageDays)} days old (captured ${exp.capturedAt}); re-survey it or set allowOld with a reason`);
  if (live && step) liveJobs.push({ tag, url: step.url, quote: e.quote });
}
const cmap = stripC(corpus);
const prose = { pattern: issue.pattern, stealThis: issue.stealThis, trend: issue.trend, title: issue.title, ...Object.fromEntries(exs.map((e, i) => [`example${i + 1}.what`, e.what])), ...Object.fromEntries(['change', 'primaryMetric', 'guardrail'].map((k) => [`test.${k}`, issue.test?.[k] ?? ''])) };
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
