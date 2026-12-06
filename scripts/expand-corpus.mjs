// Usage: node scripts/expand-corpus.mjs data/seed/<file>.json [max=300] [--dry]
// Adds seed sites to the corpus backlog: skips duplicates (id or host+path), checks each URL is reachable
// logged out (one request each), and adds at most `max` that respond OK. Queue order: groups marked
// "first" go ahead of the existing backlog; the rest go after it.
import fs from 'node:fs';
const [file, maxArg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
const max = Number(maxArg ?? 300);
const p = new URL('../data/corpus.json', import.meta.url);
const corpus = JSON.parse(fs.readFileSync(p, 'utf8'));
const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const ua = 'Mozilla/5.0 (compatible; MerchantGrowthLab/1.0; research)';
const today = new Date().toISOString().slice(0, 10);
const seen = new Set(corpus.items.flatMap((i) => [i.id, norm(i.url)]));
const cands = [];
for (const g of seed.groups) for (const [name, url] of g.items) {
  const id = slug(name);
  if (seen.has(id) || seen.has(norm(url))) { console.log('skip duplicate', id); continue; }
  seen.add(id); seen.add(norm(url));
  cands.push({ id, name, category: g.category, url, first: !!g.first });
}
async function check(c) {
  try {
    const r = await fetch(c.url, { redirect: 'follow', headers: { 'user-agent': ua }, signal: AbortSignal.timeout(15000) });
    c.urlVerified = r.ok ? 'ok' : `http-${r.status}`; c.finalUrl = r.url;
  } catch { c.urlVerified = 'error'; }
}
const q = [...cands];
await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) await check(q.shift()); }));
const ok = cands.filter((c) => c.urlVerified === 'ok').slice(0, max);
const bad = cands.filter((c) => c.urlVerified !== 'ok');
for (const b of bad) console.log('not added', b.id, b.urlVerified, b.url);
// Queue order: first groups (101+), then the existing backlog (shifted to 400+), then the rest (700+).
let n1 = 101, n2 = 700;
const add = ok.map((c) => ({ id: c.id, name: c.name, category: c.category, url: c.url, flow: 'site survey', focus: 'whole-site survey', priority: c.first ? n1++ : n2++, status: 'backlog', source: `seed-${today}`, urlVerified: 'ok', finalUrl: c.finalUrl }));
if (!dry) {
  for (const i of corpus.items) if (i.status === 'backlog' && i.source !== 'news' && i.priority <= 100) i.priority += 300;
  corpus.items.push(...add);
  fs.writeFileSync(p, JSON.stringify(corpus, null, 2));
}
console.log(`candidates ${cands.length}, reachable ${cands.length - bad.length}, added ${dry ? 0 : add.length}${dry ? ' (dry run)' : ''}`);
