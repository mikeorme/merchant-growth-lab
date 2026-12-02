// Usage: node scripts/mark-blocked.mjs <id> "<reason>"
// For a site that could not be surveyed (bot check, login wall, or fewer than 4 usable pages):
// sets its corpus status to "blocked" with the reason and removes its partial capture so the archive stays clean.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const [id, ...rest] = process.argv.slice(2);
const reason = rest.join(' ') || 'Could not be surveyed.';
const cp = path.join(root, 'data/corpus.json');
const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
const it = c.items.find((i) => i.id === id);
if (!it) { console.error('unknown id', id); process.exit(1); }
it.status = 'blocked'; it.blockedReason = reason;
fs.writeFileSync(cp, JSON.stringify(c, null, 2));
for (const p of [`data/experiences/${id}.json`, `data/captures/${id}`, `site/public/shots/${id}`, `data/evaluations/${id}.json`]) fs.rmSync(path.join(root, p), { recursive: true, force: true });
console.log('blocked', id, '-', reason);
