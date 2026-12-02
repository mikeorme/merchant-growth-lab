// Usage: node scripts/preflight.mjs
// Run first in the daily routine. Checks that (1) the sandbox can reach public sites and (2) a browser launches.
// Exits 1 with a plain-language reason so the run can stop immediately and report it.
import { launchBrowser } from '../capture/launch.mjs';
const hosts = ['https://stripe.com', 'https://www.shopify.com', 'https://www.klaviyo.com'];
let reachable = 0; const notes = [];
for (const h of hosts) {
  try { const r = await fetch(h, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; MerchantGrowthLab/1.0; research)' }, signal: AbortSignal.timeout(12000) }); if (r.status < 500) reachable++; else notes.push(`${h} -> HTTP ${r.status}`); }
  catch (e) { notes.push(`${h} -> ${String(e.cause?.code ?? e.message).slice(0, 60)}`); }
}
let browser = 'ok';
try { const b = await launchBrowser(); await b.close(); } catch (e) { browser = 'cannot launch: ' + String(e.message).split('\n')[0].slice(0, 100); }
const problems = [];
if (reachable < 2) problems.push(`The sandbox cannot reach public websites (${reachable} of ${hosts.length} reachable: ${notes.join('; ')}). Fix: allow outbound network access in this routine's cloud environment settings.`);
if (browser !== 'ok') problems.push(`Browser ${browser}.`);
console.log(JSON.stringify({ ok: problems.length === 0, reachable, of: hosts.length, browser, problems }, null, 1));
process.exit(problems.length ? 1 : 0);
