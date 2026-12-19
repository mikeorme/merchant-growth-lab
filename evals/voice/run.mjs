// Voice eval for Offer Autopsy drafts.   node evals/voice/run.mjs [--no-judge]
// Two graders run on every case in cases/:
//   code   = the voice rules from scripts/verify-issue.mjs (citation checks excluded). Cheap, deterministic.
//   judge  = a model reading newsletter/VOICE.md and deciding accept/reject. Costs a few model calls.
// Score = how often each grader agrees with the owner's labels in labels.json. Disagreements are printed so they can be read, not just counted.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '../..');
const dir = import.meta.dirname;
const useJudge = !process.argv.includes('--no-judge');
const labels = JSON.parse(fs.readFileSync(path.join(dir, 'labels.json'), 'utf8')).labels;
const voiceGuide = fs.readFileSync(path.join(root, 'newsletter/VOICE.md'), 'utf8');
const CITATION = /quote not found|no saved page|survey is \d+ days|not on the cited|"what" missing|STALE|anecdoteFacts|headerPrompt|needs 2 to 4 exhibits|missing or too short|must be 50 to 160|subject missing|preheader must/;

function codeGrade(file) {
  const r = spawnSync('node', [path.join(root, 'scripts/verify-issue.mjs'), file], { encoding: 'utf8' });
  const voice = (r.stderr || '').split('\n').filter((l) => l.startsWith('FAIL ') && !CITATION.test(l)).map((l) => l.slice(5));
  return { verdict: voice.length ? 'reject' : 'accept', findings: voice };
}

function prose(issue) {
  return ['title', 'subject', 'preheader', 'anecdote', 'bluf', 'bill', 'keep', 'bury', 'mondayMove', 'prognosis']
    .filter((k) => issue[k]).map((k) => `${k.toUpperCase()}: ${issue[k]}`).join('\n\n')
    + '\n\nEXHIBITS:\n' + (issue.exhibits ?? []).map((e) => `- ${e.what}`).join('\n');
}

const REJECT_AT = 4; // score >= this means reject
function judgeGrade(issue) {
  const prompt = `You are the editor of a weekly newsletter. Its owner rejects drafts that sound machine-written. Their voice rules:\n\n${voiceGuide}\n\nScore the draft below from 1 to 5 for how machine-sounding it is: 1 = reads like a careful human editor wrote it, 2 = one or two minor tells, 3 = several tells, 4 = clearly machine-sounding, 5 = unmistakably so. Base the score only on breaks of the rules above and on common AI patterns, and list only phrases that actually appear in the draft, copied exactly. Do not penalize a rule the draft does not break, and do not invent rules. Reply with ONLY JSON: {"score":<1-5>,"reasons":["exact phrase and the rule it breaks", "..."]} with at most 4 reasons.\n\nDRAFT:\n\n${prose(issue)}`;
  const r = spawnSync('claude', ['-p', prompt, '--output-format', 'text'], { encoding: 'utf8', timeout: 180000 });
  const m = (r.stdout || '').match(/\{[\s\S]*\}/);
  if (!m) return { verdict: 'error', findings: [(r.stderr || r.stdout || 'no output').slice(0, 200)] };
  try { const j = JSON.parse(m[0]); return { verdict: j.score >= REJECT_AT ? 'reject' : 'accept', score: j.score, findings: j.reasons ?? [] }; } catch { return { verdict: 'error', findings: ['unparseable judge output'] }; }
}

const rows = [];
for (const f of fs.readdirSync(path.join(dir, 'cases')).filter((x) => x.endsWith('.json')).sort()) {
  const id = f.replace('.json', ''); const file = path.join(dir, 'cases', f);
  const issue = JSON.parse(fs.readFileSync(file, 'utf8'));
  const human = labels[id]?.label ?? null;
  const code = codeGrade(file);
  const judge = useJudge ? judgeGrade(issue) : null;
  rows.push({ id, human, code, judge });
  console.log(`${id.padEnd(24)} human=${String(human).padEnd(7)} code=${code.verdict.padEnd(7)}${judge ? ` judge=${judge.verdict} (${judge.score ?? '?'}/5)` : ''}`);
}

const score = (g) => {
  const scored = rows.filter((r) => r.human && r[g] && r[g].verdict !== 'error');
  const agree = scored.filter((r) => r[g].verdict === r.human);
  const missedBad = scored.filter((r) => r.human === 'reject' && r[g].verdict === 'accept');
  const falseAlarm = scored.filter((r) => r.human === 'accept' && r[g].verdict === 'reject');
  return { n: scored.length, agree: agree.length, missedBad: missedBad.map((r) => r.id), falseAlarm: falseAlarm.map((r) => r.id) };
};
const summary = { date: new Date().toISOString().slice(0, 10), code: score('code'), judge: useJudge ? score('judge') : null };
console.log('\nAgreement with owner labels');
for (const g of ['code', 'judge']) if (summary[g]) console.log(`  ${g}: ${summary[g].agree}/${summary[g].n} agree; missed bad drafts: ${summary[g].missedBad.join(', ') || 'none'}; false alarms: ${summary[g].falseAlarm.join(', ') || 'none'}`);
console.log('\nUnlabeled cases (label these to grow the test set):');
for (const r of rows.filter((x) => !x.human)) console.log(`  ${r.id}: code=${r.code.verdict}${r.judge ? ` judge=${r.judge.verdict}` : ''}\n    code: ${r.code.findings.slice(0, 3).join(' | ') || '-'}\n    judge: ${(r.judge?.findings ?? []).slice(0, 3).join(' | ') || '-'}`);
fs.writeFileSync(path.join(dir, 'results', `${summary.date}.json`), JSON.stringify({ summary, rows }, null, 2));
