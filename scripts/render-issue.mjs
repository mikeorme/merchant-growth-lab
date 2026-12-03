// Render a verified issue to email HTML + Markdown.
//   node scripts/render-issue.mjs newsletter/issues/<date>.json   -> writes <date>.html, <date>.md, prints the subject line
// Links and company names come from the survey files, never from the model's text.
// The reader sees the story only: no dates, no sources list, no methodology, no footer.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { artDir, artUrl, artFiles } from './newsletter-art.mjs';

const root = path.resolve(import.meta.dirname, '..');
const file = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) { console.error('usage: render-issue.mjs <issue.json>'); process.exit(2); }
try { execFileSync('node', [path.join(root, 'scripts/verify-issue.mjs'), file], { stdio: 'inherit' }); } catch { console.error('Refusing to render an unverified issue.'); process.exit(1); }
const issue = JSON.parse(fs.readFileSync(file, 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ex = issue.exhibits.map((e) => { const exp = JSON.parse(fs.readFileSync(path.join(root, 'data/experiences', `${e.labId}.json`), 'utf8')); const st = exp.steps.find((s) => s.n === e.step); return { ...e, name: exp.name, url: st.url }; });
const missingArt = artFiles(issue).filter((f) => !fs.existsSync(path.join(artDir(issue.date), f)));
if (missingArt.length && !process.argv.includes('--no-art')) { console.error(`Missing images in site/public/newsletter/${issue.date}/: ${missingArt.join(', ')}. Run scripts/newsletter-art.mjs header and shots first.`); process.exit(1); }
const art = (f) => fs.existsSync(path.join(artDir(issue.date), f)) ? artUrl(issue.date, f) : null;
const paras = (t) => String(t).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

const link = 'color:#0b5d56';
const label = (t) => `<p style="margin:26px 0 4px;font:600 12px/1.3 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a8a8a">${t}</p>`;
const h = [];
h.push(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head><body style="margin:0;background:#fff">`);
h.push(`<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(issue.preheader)}</div>`);
h.push(`<div style="font-family:Georgia,serif;font-size:17px;max-width:600px;width:100%;margin:0 auto;padding:18px;box-sizing:border-box;color:#1d1d1d;line-height:1.6">`);
h.push(`<p style="margin:0;color:#8a8a8a;font:600 12px/1.3 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.08em">OFFER AUTOPSY · No. ${esc(issue.number)}</p>`);
if (art('header.jpg')) h.push(`<img src="${art('header.jpg')}" width="564" alt="" style="display:block;width:100%;max-width:564px;height:auto;border-radius:6px;margin:10px 0 4px">`);
h.push(`<h1 style="font-size:25px;line-height:1.25;margin:8px 0 16px">${esc(issue.title)}</h1>`);
for (const p of paras(issue.anecdote)) h.push(`<p style="margin:0 0 14px">${esc(p)}</p>`);
h.push(label('BLUF (Bottom Line Up Front)'), `<p style="margin:0 0 14px"><b>${esc(issue.bluf)}</b></p>`);
h.push(label('Exhibits'));
for (const [i, e] of ex.entries()) { const shot = art(`exhibit-${i + 1}.jpg`); h.push(`<p style="margin:0 0 6px"><b><a href="${esc(e.url)}" style="${link}">${esc(e.name)}</a></b></p><p style="margin:0 0 8px">${esc(e.what)}</p>` + (shot ? `<a href="${esc(e.url)}"><img src="${shot}" width="564" alt="${esc(e.quote)}" style="display:block;width:100%;max-width:564px;height:auto;border:1px solid #e2e2e2;border-radius:4px;margin:0 0 22px"></a>` : `<p style="margin:0 0 18px;padding-left:12px;border-left:3px solid #e2e2e2;color:#555"><i>&ldquo;${esc(e.quote)}&rdquo;</i></p>`)); }
h.push(label('The bill'), ...paras(issue.bill).map((p) => `<p style="margin:0 0 14px">${esc(p)}</p>`));
h.push(label('Keep / Bury'), `<p style="margin:0 0 8px"><b>Keep:</b> ${esc(issue.keep)}</p><p style="margin:0 0 14px"><b>Bury:</b> ${esc(issue.bury)}</p>`);
h.push(label('Monday move'), `<p style="margin:0 0 14px">${esc(issue.mondayMove)}</p>`);
if (issue.prognosis) h.push(label('Prognosis'), `<p style="margin:0 0 14px">${esc(issue.prognosis)}</p>`);
h.push(`</div></body></html>`);

const md = [...(art('header.jpg') ? [`![](${art('header.jpg')})`, ''] : []), `# ${issue.title}`, `_Offer Autopsy No. ${issue.number}_`, '', ...paras(issue.anecdote).flatMap((p) => [p, '']), `**BLUF (Bottom Line Up Front).** ${issue.bluf}`, '', '**Exhibits**', '',
  ...ex.flatMap((e, i) => [`**[${e.name}](${e.url})** ${e.what}`, art(`exhibit-${i + 1}.jpg`) ? `![${e.quote}](${art(`exhibit-${i + 1}.jpg`)})` : `> “${e.quote}”`, '']), `**The bill.** ${paras(issue.bill).join(' ')}`, '', `**Keep:** ${issue.keep}`, `**Bury:** ${issue.bury}`, '', `**Monday move.** ${issue.mondayMove}`];
if (issue.prognosis) md.push('', `**Prognosis.** ${issue.prognosis}`);
const base = file.replace(/\.json$/, '');
fs.writeFileSync(base + '.html', h.join('')); fs.writeFileSync(base + '.md', md.join('\n') + '\n');
// Email copy: Gmail's send tool drops remote images, so the email carries them as inline attachments (cid:attN, in this order).
const files = artFiles(issue).filter((f) => fs.existsSync(path.join(artDir(issue.date), f)));
let email = h.join('');
files.forEach((f, n) => { email = email.split(artUrl(issue.date, f)).join(`cid:att${n}`); });
fs.writeFileSync(base + '.email.html', email);
const sha = (f) => execFileSync('shasum', ['-a', '256', f]).toString().split(' ')[0];
fs.writeFileSync(base + '.attachments.json', JSON.stringify(files.map((f) => { const abs = path.join(artDir(issue.date), f); return { filename: f, mimeType: 'image/jpeg', inline: true, content: `sha256:${sha(abs)}:${abs}` }; }), null, 2) + '\n');
console.log(`SUBJECT: [Draft] ${issue.subject}`);
