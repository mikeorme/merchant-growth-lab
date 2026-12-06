// Usage: node scripts/site-art.mjs <name> "<scene prompt>"   -> site/public/art/<name>.jpg (1600px wide)
// Makes a site illustration with Codex's built-in image tool (ChatGPT login; runs on the owner's Mac only).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
const [name, scene] = process.argv.slice(2);
if (!name || !scene || scene.length < 40) { console.error('usage: site-art.mjs <name> "<scene, 40+ chars>"'); process.exit(2); }
const CODEX = process.env.CODEX_BIN || '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
if (!fs.existsSync(CODEX)) { console.error('Codex CLI not found; this only runs on the owner\'s Mac'); process.exit(1); }
const RULES = 'A two-color linocut print: carved black ink plus one vermilion red on warm off-white paper, with visible carving marks and uneven ink coverage. Wide landscape (1536x1024) with generous empty space on one side. No anthropomorphism: no faces, eyes or limbs on objects, no characters or mascots, no people. Absolutely no text, letters, numbers, signs with writing, logos or brand names.';
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'site-art-'));
const prompt = `Use your built-in image_gen tool (not the CLI fallback) to generate ONE image, then copy the generated file into the current directory as art.png and reply with only its path. Image: ${scene} ${RULES}`;
execFileSync(CODEX, ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', work, prompt], { stdio: ['ignore', 'ignore', 'inherit'], timeout: 600000 });
const png = path.join(work, 'art.png');
if (!fs.existsSync(png)) { console.error('no image produced'); process.exit(1); }
const out = path.join(root, 'site/public/art', name + '.jpg');
fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '--resampleWidth', '1600', png, '--out', out], { stdio: 'ignore' });
fs.rmSync(work, { recursive: true, force: true });
console.log('wrote ' + path.relative(root, out));
