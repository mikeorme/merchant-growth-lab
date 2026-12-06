import rubric from '../../../data/rubric.json';
import corpus from '../../../data/corpus.json';
import patternsFile from '../../../data/patterns.json';

export type Step = {
  n: number; title: string; url: string; screenshot: string; mobileScreenshot?: string;
  elapsedMs?: number; clicks?: number; fieldsFilled?: number; note?: string; tags?: string[];
  kind?: string; textFile?: string; via?: string; description?: string; headings?: string[]; ctas?: string[]; prices?: string[];
};
export type Dossier = { sections: { id: string; title: string; summary: string; keyPoints: string[]; table?: { columns: string[]; rows: string[][] }; gaps?: string[] }[] };
export type Experience = {
  id: string; name: string; category: string; url: string; flow: string; capturedAt: string;
  status: string; blockedReason?: string; rubricVersion: string; steps: Step[];
  claims?: { text: string; verdict: 'proven' | 'plausible' | 'unsupported'; step: number; evidenceStep: number | null }[];
  scores?: Record<string, { score: number | null; evidence: string; step: number | null }>;
  read?: any; sources?: string[];
  surveyMode?: 'full' | 'lite'; signupPath?: string; focus?: string;
  signupEnd?: { state: string; clicks?: number; url?: string; fields?: { type: string; label: string }[]; alternatives?: string[]; consent?: string[] }; dossier?: Dossier; stack?: Record<string, any>; navMap?: { label: string; href: string; area?: string; kind: string }[];
};
export type Brief = {
  date: string; headline: string; oneLiner?: string; featured: string; batch: string[];
  newFromNews?: { name: string; url: string; why: string }[]; questionsForReader: string[]; cost?: any;
};

const exps = import.meta.glob('../../../data/experiences/*.json', { eager: true, import: 'default' }) as Record<string, Experience>;
const briefs = import.meta.glob('../../../data/briefs/*.json', { eager: true, import: 'default' }) as Record<string, Brief>;

export const experiences: Experience[] = Object.values(exps).sort((a, b) => a.id.localeCompare(b.id));
export const allBriefs: Brief[] = Object.values(briefs).sort((a, b) => b.date.localeCompare(a.date));
export const expById = (id: string) => experiences.find((e) => e.id === id);
export { rubric, corpus };
export const dims = rubric.lenses.flatMap((l) => l.dimensions.map((d) => ({ ...d, lens: l.id, lensLabel: l.label })));

export const accession = (id: string) => {
  const i = corpus.items.findIndex((c) => c.id === id);
  return 'MGL-' + String((i < 0 ? 0 : i) + 1).padStart(4, '0');
};
export const mmss = (ms = 0) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
export const overall = (e: Experience) => {
  const v = Object.values(e.scores ?? {}).map((s) => s.score).filter((s): s is number => s !== null);
  return v.length ? { mean: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null;
};
export const base = (p = '') => (import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + p.replace(/^\//, ''));
export const stale = (e: Experience) => (Date.now() - new Date(e.capturedAt).getTime()) / 86400000 > 180;

export type PatternExample = { siteId: string; step: number; quote: string; note: string };
export type Pattern = {
  id: string; title: string; cost: string; blurb: string; area: string;
  move: { change: string; metric: string; guardrail: string; decision: string };
  examples: PatternExample[]; works: PatternExample;
};
export const patterns = patternsFile.patterns as Pattern[];
export const siteName = (id: string) => expById(id)?.name ?? id;
export const stepShot = (id: string, n: number) => { const s = expById(id)?.steps.find((x) => x.n === n); return s ? base(s.screenshot) : null; };
