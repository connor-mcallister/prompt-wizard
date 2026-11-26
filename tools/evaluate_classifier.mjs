#!/usr/bin/env node
/**
 * Compare the wording rules, the local classifier and a combined route on held-out requests.
 *   npm run evaluate:classifier            real model (needs internet once; downloads into a temp folder)
 *   npm run evaluate:classifier -- --mock  logic dry run with a fake embedder (accuracy is meaningless)
 * Results describe only the small fixture in tests/fixtures/classifier-heldout.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { interpretTask } from '../extension/core/review.js';
import { createTaskClassifier, DEFAULT_POLICY } from '../extension/core/classifier.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(readFileSync(join(root, 'tests/fixtures/classifier-heldout.json'), 'utf8'));
const mock = process.argv.includes('--mock');

async function makeEmbed() {
  if (mock) return (await import('./mock_embedder.mjs')).mockEmbed;
  const temp = mkdtempSync(join(tmpdir(), 'ai-librarian-eval-'));
  writeFileSync(join(temp, 'package.json'), '{"name":"eval","private":true,"type":"module"}');
  console.log('Installing the model runtime into a temporary folder (first run only)…');
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '@huggingface/transformers@4.3.2', '--no-audit', '--no-fund'], { cwd: temp, stdio: 'inherit', shell: process.platform === 'win32' });
  const { pipeline } = await import(pathToFileURL(join(temp, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs')).href);
  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' });
  process.on('exit', () => rmSync(temp, { recursive: true, force: true }));
  return async text => (await extractor(text, { pooling: 'mean', normalize: true })).data;
}

const embed = await makeEmbed();
const classifier = createTaskClassifier({ embed });
const rows = [];
for (const item of fixture.items) {
  const { ranked } = await classifier.scores(item.prompt);
  rows.push({ ...item, rules: interpretTask(item.prompt).taskId, ranked });
}

const decide = (row, minScore, minMargin) => {
  const [best, second] = row.ranked;
  if (!best || best.score < minScore || best.score - (second?.score ?? 0) < minMargin) return null;
  return best.taskId;
};
const pct = (n, d) => d ? `${Math.round(100 * n / d)}%` : 'n/a';

function summarize(minScore, minMargin, verbose = false) {
  let rulesRight = 0, clfAnswered = 0, clfRight = 0, abstainGood = 0, abstainTotalGeneral = 0;
  let shown = 0, shownHelps = 0, shownHarms = 0;
  for (const row of rows) {
    const clf = decide(row, minScore, minMargin);
    if (row.rules === row.expected) rulesRight++;
    if (row.expected === 'general') { abstainTotalGeneral++; if (clf === null) abstainGood++; }
    if (clf !== null) { clfAnswered++; if (clf === row.expected) clfRight++; }
    if (clf !== null && clf !== row.rules) {
      shown++;
      if (clf === row.expected && row.rules !== row.expected) shownHelps++;
      if (row.rules === row.expected && clf !== row.expected) shownHarms++;
      if (verbose) console.log(`  suggestion differs: "${row.prompt.slice(0, 60)}" expected=${row.expected} rules=${row.rules} model=${clf}`);
    }
  }
  return { rulesRight, clfAnswered, clfRight, abstainGood, abstainTotalGeneral, shown, shownHelps, shownHarms };
}

console.log(`\nHeld-out requests: ${rows.length} (${mock ? 'MOCK embedder: logic check only' : 'real model'})`);
const base = summarize(DEFAULT_POLICY.minScore, DEFAULT_POLICY.minMargin, true);
console.log(`\nRules alone correct: ${base.rulesRight}/${rows.length} (${pct(base.rulesRight, rows.length)})`);
console.log(`With the default policy (minScore ${DEFAULT_POLICY.minScore}, minMargin ${DEFAULT_POLICY.minMargin}):`);
console.log(`  model answered ${base.clfAnswered}/${rows.length}; correct when it answered: ${base.clfRight}/${base.clfAnswered} (${pct(base.clfRight, base.clfAnswered)})`);
console.log(`  correctly abstained on unclear requests: ${base.abstainGood}/${base.abstainTotalGeneral}`);
console.log(`  suggestions shown (differ from rules): ${base.shown}; would have fixed a wrong rules reading: ${base.shownHelps}; would have contradicted a correct one: ${base.shownHarms}`);

console.log('\nThreshold sweep (answered / correct-when-answered / helps / harms):');
console.log('minScore  margin   answered  precision  helps  harms');
for (const minScore of [0.3, 0.4, 0.5, 0.6]) for (const minMargin of [0, 0.03, 0.06]) {
  const r = summarize(minScore, minMargin);
  console.log(`${String(minScore).padEnd(9)} ${String(minMargin).padEnd(8)} ${String(r.clfAnswered).padEnd(9)} ${pct(r.clfRight, r.clfAnswered).padEnd(10)} ${String(r.shownHelps).padEnd(6)} ${r.shownHarms}`);
}
console.log('\nPick thresholds by comparing helps against harms on a larger held-out set. 40 requests is a smoke test, not proof.');
