// Render a verified issue to email HTML + Markdown.
//   node scripts/render-issue.mjs newsletter/issues/<date>.json   -> writes <date>.html, <date>.md, prints the subject line
// Links, site names and capture dates come from the survey files, never from the model's text.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const file = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) { console.error('usage: render-issue.mjs <issue.json>'); process.exit(2); }
try { execFileSync('node', [path.join(root, 'scripts/verify-issue.mjs'), file], { stdio: 'inherit' }); } catch { console.error('Refusing to render an unverified issue.'); process.exit(1); }
const issue = JSON.parse(fs.readFileSync(file, 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ex = issue.examples.map((e) => { const exp = JSON.parse(fs.readFileSync(path.join(root, 'data/experiences', `${e.labId}.json`), 'utf8')); const st = exp.steps.find((s) => s.n === e.step); return { ...e, name: exp.name, url: st.url, capturedAt: exp.capturedAt }; });
const dates = ex.map((e) => e.capturedAt).sort();
const range = dates[0] === dates.at(-1) ? dates[0] : `${dates[0]} to ${dates.at(-1)}`;

// Price & Promise Changes (Option B): from the week's Pricing Watch run, if there is one.
const pwDir = path.join(root, 'newsletter/pricewatch/reports', issue.date);
let changes = null;
if (fs.existsSync(path.join(pwDir, 'changes.json'))) {
  const ch = JSON.parse(fs.readFileSync(path.join(pwDir, 'changes.json'), 'utf8'));
  const labels = Object.fromEntries((JSON.parse(fs.readFileSync(path.join(root, 'newsletter/pricewatch/watchlist.json'), 'utf8')).pages).map((p) => [p.id, p.label]));
  const moved = ch.pages.filter((p) => !p.error && !p.baseline && p.significance !== 'none' && p.significance !== 'copy-only');
  changes = { watched: ch.pages.length, baselines: ch.pages.filter((p) => p.baseline).length, errors: ch.pages.filter((p) => p.error).length, items: moved.map((p) => {
    const cf = path.join(pwDir, `${p.id}.commentary.json`); const c = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : null;
    return { label: labels[p.id] ?? p.id, url: p.url, headline: c?.headline ?? `${p.significance} change`, items: c?.items ?? [] }; }) };
}
const changesLine = !changes ? null : changes.items.length ? null : changes.baselines === changes.watched ? `First week of watching: baselines recorded for ${changes.watched} pricing pages. Changes start showing next issue.` : `Watched ${changes.watched} pricing pages this week; nothing material moved.`;

const H = (t) => `<h2 style="font-size:18px;margin:22px 0 6px">${t}</h2>`;
const h = [];
h.push(`<div style="font-family:Georgia,serif;max-width:680px;margin:0 auto;color:#1d1d1d;line-height:1.55">`);
h.push(`<p style="margin:0;color:#888;font-size:13px;letter-spacing:.04em">OFFER AUTOPSY · No. ${esc(issue.number)} · pages captured ${esc(range)}</p>`);
h.push(`<h1 style="font-size:28px;margin:6px 0 10px">${esc(issue.title)}</h1>`);
h.push(`<p><b>The pattern.</b> ${esc(issue.pattern)}</p>`);
h.push(H('Three real examples'.replace('Three', ['', 'One', 'Two', 'Three', 'Four'][ex.length])));
h.push('<ul style="padding-left:18px">' + ex.map((e) => `<li style="margin:8px 0"><b><a href="${esc(e.url)}" style="color:#0b5d56">${esc(e.name)}</a></b> (captured ${esc(e.capturedAt)}): ${esc(e.what)} The page says: &ldquo;${esc(e.quote)}&rdquo;</li>`).join('') + '</ul>');
h.push(`<p><b>Steal this.</b> ${esc(issue.stealThis)}</p>`);
h.push(`<p><b>Test it.</b> ${esc(issue.test.change)} Primary metric: ${esc(issue.test.primaryMetric)}. Guardrail: ${esc(issue.test.guardrail)}. Decision rule: ${esc(issue.test.decisionRule)} <i>(A test idea, not a result.)</i></p>`);
h.push(`<p><b>Where this points.</b> ${esc(issue.trend)} <i style="color:#777">(Interpretation, not evidence.)</i></p>`);
if (changes) {
  h.push(H('Price &amp; Promise Changes'));
  if (changesLine) h.push(`<p>${esc(changesLine)}</p>`);
  for (const c of changes.items) h.push(`<p style="margin:6px 0"><b><a href="${esc(c.url)}" style="color:#0b5d56">${esc(c.label)}</a>: ${esc(c.headline)}</b><br>${c.items.map((i) => `${esc(i.observation)} <i>${esc(i.soWhat)}</i>`).join('<br>')}</p>`);
  if (changes.errors) h.push(`<p style="font-size:13px;color:#777">${changes.errors} page(s) could not be checked this week.</p>`);
}
h.push(`<p style="font-size:12px;color:#777;border-top:1px solid #ddd;padding-top:8px;margin-top:26px">Every quote and figure above was checked against pages captured by the Merchant Growth Lab (and, before sending, re-checked against the live page). Notes marked "on a later look" are the author's own checks and are not machine-verified. Pages change; each example carries its capture date. Spotted a mistake? Reply and it gets corrected in the next issue. Interpretation and test ideas are the model's, not facts.</p></div>`);
const md = [`# ${issue.title}`, `_Offer Autopsy No. ${issue.number} · pages captured ${range}_`, '', `**The pattern.** ${issue.pattern}`, '', ...ex.map((e) => `- **[${e.name}](${e.url})** (captured ${e.capturedAt}): ${e.what} The page says: “${e.quote}”`), '', `**Steal this.** ${issue.stealThis}`, '', `**Test it.** ${issue.test.change} Primary metric: ${issue.test.primaryMetric}. Guardrail: ${issue.test.guardrail}. Decision rule: ${issue.test.decisionRule} _(A test idea, not a result.)_`, '', `**Where this points.** ${issue.trend} _(Interpretation, not evidence.)_`];
if (changes) { md.push('', '## Price & Promise Changes'); if (changesLine) md.push(changesLine); for (const c of changes.items) md.push(`- **[${c.label}](${c.url}): ${c.headline}** ${c.items.map((i) => `${i.observation} _${i.soWhat}_`).join(' ')}`); }
const base = file.replace(/\.json$/, '');
fs.writeFileSync(base + '.html', h.join('')); fs.writeFileSync(base + '.md', md.join('\n') + '\n');
console.log(`SUBJECT: [Draft] Offer Autopsy No. ${issue.number}: ${issue.title}`);
