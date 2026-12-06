import Ajv from 'ajv';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
const rubric = readJson(path.join(root, 'data/rubric.json'));
const dims = new Set(rubric.lenses.flatMap((l) => l.dimensions.map((d) => d.id)));
const vExp = ajv.compile(readJson(path.join(root, 'data/schema/experience.schema.json')));
const vBrief = ajv.compile(readJson(path.join(root, 'data/schema/brief.schema.json')));

const has = (corpus, tok) => new RegExp('(?<![\\d.])' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\d|\\.\\d*[1-9]|[kmb]\\b)').test(corpus); // whole-figure match: $9 must not match $99 or $9.50, but $15 may match $15.00 and $100 must not match $100K
let bad = 0;
const fail = (m) => { console.error('FAIL', m); bad++; };
const ids = new Set();
const siteText = {}; // id -> { pageText, corpusText }, used to check patterns against captured pages

for (const f of fs.existsSync(path.join(root, 'data/experiences')) ? fs.readdirSync(path.join(root, 'data/experiences')) : []) {
  if (!f.endsWith('.json')) continue;
  const p = path.join(root, 'data/experiences', f);
  const d = readJson(p);
  if (!vExp(d)) fail(`${f}: ${ajv.errorsText(vExp.errors)}`);
  ids.add(d.id);
  if (d.id + '.json' !== f) fail(`${f}: id mismatch`);
  const norm = (t) => t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  const pageText = {};
  for (const s of d.steps ?? []) {
    if (!fs.existsSync(path.join(root, 'site/public', s.screenshot))) fail(`${f}: missing screenshot ${s.screenshot}`);
    if (s.textFile) { const tp = path.join(root, s.textFile); if (!fs.existsSync(tp)) fail(`${f}: missing page text ${s.textFile}`); else pageText[s.n] = norm(fs.readFileSync(tp, 'utf8')); }
  }
  const nSteps = (d.steps ?? []).length;
  const quoteOk = (step, q) => pageText[step] && norm(q).length > 0 && pageText[step].includes(norm(q));
  for (const c of d.claims ?? []) {
    if (c.step > nSteps) fail(`${f}: claim step ${c.step} out of range`);
    else if (pageText[c.step] && !quoteOk(c.step, c.text)) fail(`${f}: claim not found verbatim on step ${c.step}: "${c.text.slice(0, 60)}"`);
  }
  // Site messaging carries no per-fact citations, so guard against invented specifics instead:
  // every price, percentage, count and colour in a summary, key point or table cell must appear in this site's saved text or signals.
  const stripC = (t) => t.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/([$€£])\s+(?=\d)/g, '$1'); // sites often split a price across lines: '$' then '17'
  const corpusText = stripC(Object.values(pageText).join(' ') + ' ' + JSON.stringify((d.steps ?? []).map((st) => st.signals ?? {})) + ' ' + JSON.stringify(d.navMap ?? []));
  const specifics = (t) => stripC(t).match(/[$€£]\d[\d]*(?:\.\d+)?[kmb]?\b|\d+(?:\.\d+)?(?:%|¢)|\d+\.\d+|\b\d{3,}\b|#[0-9a-f]{6}/g) ?? [];
  siteText[d.id] = { pageText, corpusText, norm, specifics };
  for (const sec of d.dossier?.sections ?? []) {
    const strings = [sec.summary, ...sec.keyPoints, ...(sec.table ? sec.table.rows.flat() : []), ...(sec.gaps ?? [])];
    for (const str of strings) for (const tok of specifics(str)) if (!has(corpusText, tok)) fail(`${f}: dossier ${sec.id} cites "${tok}", not found in captured text or signals: "${str.slice(0, 70)}"`);
    if (sec.table) for (const r of sec.table.rows) if (r.length !== sec.table.columns.length) fail(`${f}: dossier ${sec.id} table row width mismatch`);
  }
  if (d.status === 'evaluated' && d.surveyMode === 'full' && !d.dossier) fail(`${f}: full survey evaluated without a dossier`);
  for (const [k, v] of Object.entries(d.scores ?? {})) {
    if (!dims.has(k)) fail(`${f}: unknown dimension ${k}`);
    if (v.score !== null && !v.evidence) fail(`${f}: score ${k} lacks evidence`);
    if (v.step && v.step > nSteps) fail(`${f}: score ${k} step ${v.step} out of range`);
  }
}
for (const f of fs.existsSync(path.join(root, 'data/briefs')) ? fs.readdirSync(path.join(root, 'data/briefs')) : []) {
  if (!f.endsWith('.json')) continue;
  const d = readJson(path.join(root, 'data/briefs', f));
  if (!vBrief(d)) fail(`${f}: ${ajv.errorsText(vBrief.errors)}`);
  if (!ids.has(d.featured)) fail(`${f}: featured ${d.featured} has no experience file`);
}

// Patterns (data/patterns.json): the homepage's findings. Every example quote must appear verbatim on its cited page,
// every figure in a note must appear in that site's captured text, and the visible copy must not describe how the lab works.
const patternsPath = path.join(root, 'data/patterns.json');
if (fs.existsSync(patternsPath)) {
  const pats = readJson(patternsPath).patterns ?? [];
  const banned = [/\bsurvey(ed|s)?\b/i, /\bcaptur(e|ed|es)\b/i, /\bscrap/i, /\bdata ?set\b/i, /\brubric\b/i, /\bour (data|research|analysis)\b/i, /\bwe (analy[sz]ed|surveyed|captured)\b/i, /\blite\b/i, /—/];
  const seenPat = new Set();
  for (const pt of pats) {
    const where = `patterns.json ${pt.id}`;
    if (seenPat.has(pt.id)) fail(`${where}: duplicate id`); seenPat.add(pt.id);
    for (const k of ['title', 'cost', 'blurb', 'area']) if (!pt[k] || pt[k].length < (k === 'area' ? 3 : 20)) fail(`${where}: ${k} missing or too short`);
    for (const k of ['change', 'metric', 'guardrail', 'decision']) if (!pt.move?.[k] || pt.move[k].length < 20) fail(`${where}: move.${k} missing or too short`);
    if (pt.title.split(/\s+/).length > 18) fail(`${where}: title over 18 words`);
    if ((pt.examples ?? []).length < 3) fail(`${where}: needs at least 3 examples`);
    const visible = [pt.title, pt.cost, pt.blurb, ...Object.values(pt.move ?? {}), ...[...(pt.examples ?? []), pt.works].filter(Boolean).map((e) => e.note)];
    for (const str of visible) for (const re of banned) if (re.test(str)) fail(`${where}: wording "${str.slice(0, 50)}..." matches ${re}`);
    for (const [kind, ex] of [...(pt.examples ?? []).map((e) => ['example', e]), ['works', pt.works]]) {
      if (!ex) { fail(`${where}: missing works example`); continue; }
      const st = siteText[ex.siteId];
      if (!st) { fail(`${where}: ${kind} site ${ex.siteId} has no experience file`); continue; }
      if (st.pageText[ex.step] === undefined) { fail(`${where}: ${kind} ${ex.siteId} has no page ${ex.step}`); continue; }
      if (!st.pageText[ex.step].includes(st.norm(ex.quote))) fail(`${where}: ${kind} quote not found verbatim on ${ex.siteId} page ${ex.step}: "${ex.quote.slice(0, 60)}"`);
      for (const tok of st.specifics(ex.note)) if (!has(st.corpusText, tok)) fail(`${where}: ${kind} note for ${ex.siteId} cites "${tok}", not found in that site's captured text`);
    }
  }
  console.log(`patterns ${pats.length}`);
}
const corpus = readJson(path.join(root, 'data/corpus.json'));
const seen = new Set();
for (const c of corpus.items) {
  if (seen.has(c.id)) fail(`corpus duplicate id ${c.id}`);
  seen.add(c.id);
}
console.log(`corpus ${corpus.items.length} items; experiences ${ids.size}; ${bad ? bad + ' problems' : 'ok'}`);
process.exit(bad ? 1 : 0);
