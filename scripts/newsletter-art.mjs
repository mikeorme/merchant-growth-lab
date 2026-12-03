// Images for an Offer Autopsy issue, served from GitHub Pages so the email can show them.
//   node scripts/newsletter-art.mjs header <issue.json>   header illustration from issue.headerPrompt, via Codex's built-in image tool (ChatGPT login; runs on the owner's Mac only)
//   node scripts/newsletter-art.mjs shots  <issue.json>   one screenshot per exhibit: the live page, scrolled to the quoted words, with the quote highlighted
//   node scripts/newsletter-art.mjs wait   <issue.json>   after pushing, wait until every image is live on Pages (up to 6 minutes)
// Files go to site/public/newsletter/<date>/ (header.jpg, exhibit-N.jpg) and are served at PAGES/newsletter/<date>/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const PAGES = 'https://mikeorme.github.io/merchant-growth-lab';
const root = path.resolve(import.meta.dirname, '..');
export const artDir = (date) => path.join(root, 'site/public/newsletter', date);
export const artUrl = (date, f) => `${PAGES}/newsletter/${date}/${f}`;
export const artFiles = (issue) => ['header.jpg', ...issue.exhibits.map((_, i) => `exhibit-${i + 1}.jpg`)];

const STYLE = 'Whimsical digital illustration for an email newsletter header, wide landscape (1536x1024). Soft pastel palette (teal, cream, coral), clean flat shapes with a gentle grain texture, playful editorial style, a little empty space at the top. Absolutely no text, letters, numbers, logos, brand names or real people anywhere in the image.';
const CODEX = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';

async function header(issue) {
  if (!issue.headerPrompt || issue.headerPrompt.length < 40) throw new Error('issue.headerPrompt missing: describe one whimsical scene that sums up the issue (objects and action, no text, no real brands or people)');
  if (!fs.existsSync(CODEX)) throw new Error(`Codex CLI not found at ${CODEX}: the header image can only be made on the owner's Mac (ChatGPT app installed and signed in)`);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-header-'));
  const prompt = `Use your built-in image_gen tool (not the CLI fallback) to generate ONE image, then copy the generated file into the current directory as header.png and reply with only its path. Image: ${issue.headerPrompt} ${STYLE}`;
  execFileSync(CODEX, ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', work, prompt], { stdio: ['ignore', 'ignore', 'inherit'], timeout: 600000 });
  const png = path.join(work, 'header.png');
  if (!fs.existsSync(png)) throw new Error('Codex finished but no header.png was produced');
  fs.mkdirSync(artDir(issue.date), { recursive: true });
  const out = path.join(artDir(issue.date), 'header.jpg');
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '78', '--resampleWidth', '1200', png, '--out', out], { stdio: 'ignore' }); // macOS built-in; ~150 KB for email
  fs.rmSync(work, { recursive: true, force: true });
  console.log('wrote ' + path.relative(root, out));
}

async function shots(issue) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  fs.mkdirSync(artDir(issue.date), { recursive: true });
  const problems = [];
  for (const [i, e] of issue.exhibits.entries()) {
    const exp = JSON.parse(fs.readFileSync(path.join(root, 'data/experiences', `${e.labId}.json`), 'utf8'));
    const url = exp.steps.find((s) => s.n === e.step)?.url;
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    for (const t of [/accept all/i, /^accept$/i, /i agree/i, /got it/i, /^ok$/i]) { const b = page.getByRole('button', { name: t }).first(); if (await b.isVisible({ timeout: 300 }).catch(() => false)) { await b.click({ timeout: 1000 }).catch(() => {}); break; } }
    // Find the smallest visible element whose text contains the quote, highlight it, and frame it.
    const box = await page.evaluate((q) => {
      const norm = (t) => (t ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
      const want = norm(q);
      const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      let best = null;
      for (const el of document.querySelectorAll('body *')) {
        if (!vis(el) || !norm(el.innerText).includes(want)) continue;
        if (!best || el.innerText.length < best.innerText.length) best = el;
      }
      if (!best) return null;
      for (const el of [document.documentElement, document.body]) el.style.setProperty('scroll-behavior', 'auto', 'important'); // smooth scrolling would move the page after we measure it
      // Frame the surrounding card (e.g. a plan card) when there is one, so the shot shows the badge with its price and button.
      let card = best;
      for (let p = best.parentElement; p && p !== document.body; p = p.parentElement) { const r = p.getBoundingClientRect(); if (r.width > 700 || r.height > 760) break; card = p; }
      best.scrollIntoView({ block: 'center' });
      const cr = card.getBoundingClientRect();
      if (cr.height < 700) window.scrollBy(0, cr.top + cr.height / 2 - window.innerHeight / 2);
      const qr = best.getBoundingClientRect(); if (qr.top < 60) window.scrollBy(0, qr.top - 60); else if (qr.bottom > window.innerHeight - 60) window.scrollBy(0, qr.bottom - window.innerHeight + 60); // the quote itself must always be in frame
      { const q = best.getBoundingClientRect(), c2 = card.getBoundingClientRect(); if (Math.max(q.bottom, c2.bottom) - Math.min(q.top, c2.top) > window.innerHeight - 72) window.scrollBy(0, q.top - 40); } // card taller than the screen: start the shot at the quote
      for (const el of document.querySelectorAll('body *')) { const pos = getComputedStyle(el).position; if ((pos === 'fixed' || pos === 'sticky') && !el.contains(best)) el.style.setProperty('visibility', 'hidden', 'important'); } // sticky bars and cookie banners would cover the shot
      best.style.outline = '3px solid #e8604c'; best.style.outlineOffset = '4px'; best.style.borderRadius = '4px';
      const r = best.getBoundingClientRect(), c = card.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, card: { x: c.x, y: c.y, w: c.width, h: c.height } };
    }, e.quote);
    if (!box) { problems.push(`exhibit ${i + 1} (${e.labId}): the quote is not on the live page; re-run verify --live`); await page.close(); continue; }
    await page.waitForTimeout(500);
    const vw = 1280, vh = 900, pad = 36;
    const u = box.card && box.card.h >= 120 ? { x1: Math.min(box.card.x, box.x), y1: Math.min(box.card.y, box.y), x2: Math.max(box.card.x + box.card.w, box.x + box.w), y2: Math.max(box.card.y + box.card.h, box.y + box.h) } : null; // card and quote together
    let f = u && u.y2 - u.y1 + 2 * pad <= vh ? { x: u.x1 - pad, y: u.y1 - pad, w: u.x2 - u.x1 + 2 * pad, h: u.y2 - u.y1 + 2 * pad } : { x: box.x - 180, y: box.y - 150, w: box.w + 360, h: box.h + 300 };
    if (u && u.y2 - u.y1 + 2 * pad > vh) f = { x: u.x1 - pad, y: box.y - 24, w: u.x2 - u.x1 + 2 * pad, h: 620 };
    const cw = Math.min(vw, Math.max(760, f.w)), ch = Math.min(vh, Math.max(420, f.h));
    const cx = Math.max(0, Math.min(vw - cw, f.x + f.w / 2 - cw / 2)), cy = Math.max(0, Math.min(vh - ch, f.y + f.h / 2 - ch / 2));
    const out = path.join(artDir(issue.date), `exhibit-${i + 1}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 72, clip: { x: cx, y: cy, width: cw, height: ch } });
    console.log('wrote ' + path.relative(root, out));
    await page.close();
  }
  await browser.close();
  if (problems.length) { for (const p of problems) console.error('FAIL', p); process.exit(1); }
}

async function wait(issue) {
  const urls = artFiles(issue).map((f) => artUrl(issue.date, f));
  const until = Date.now() + 6 * 60000;
  for (;;) {
    const missing = [];
    for (const u of urls) { const r = await fetch(u, { method: 'HEAD' }).catch(() => null); if (!r?.ok) missing.push(u); }
    if (!missing.length) { console.log(`ok: ${urls.length} images live on Pages`); return; }
    if (Date.now() > until) { console.error('FAIL not live yet:\n' + missing.join('\n')); process.exit(1); }
    await new Promise((r) => setTimeout(r, 15000));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, file] = process.argv.slice(2);
  if (!['header', 'shots', 'wait'].includes(cmd) || !file) { console.error('usage: newsletter-art.mjs header|shots|wait <issue.json>'); process.exit(2); }
  const issue = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  await { header, shots, wait }[cmd](issue);
}
