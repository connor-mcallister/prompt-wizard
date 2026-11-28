import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTaskClassifier, planSuggestion, classifierText, cosine, DEFAULT_POLICY } from '../extension/core/classifier.js';
import { TASK_EXAMPLES, CLASSIFIER_TASK_IDS } from '../extension/core/task-examples.js';
import { loadLocalEmbedder, resetEmbedderForTests, REQUIRED_ASSETS } from '../extension/core/embedder.js';
import { TASKS, interpretTask } from '../extension/core/review.js';
import { mockEmbed } from '../tools/mock_embedder.mjs';

const manifest = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../extension/wizard.html', import.meta.url), 'utf8');
const wizard = readFileSync(new URL('../extension/wizard.js', import.meta.url), 'utf8');

// Controlled embedder: each task gets its own axis so scores are exact and predictable.
const axes = CLASSIFIER_TASK_IDS;
const unit = i => Object.assign(new Array(axes.length + 1).fill(0), { [i]: 1 });
function axisEmbedder(mapping) {
  const byExample = new Map();
  axes.forEach((id, i) => TASK_EXAMPLES[id].forEach(text => byExample.set(text, unit(i))));
  return async text => byExample.get(text) ?? mapping(text);
}

test('example taxonomy matches the wizard tasks and keeps general as the abstain route', () => {
  const taskIds = TASKS.map(task => task.id);
  for (const id of CLASSIFIER_TASK_IDS) assert.ok(taskIds.includes(id), `${id} is a known task`);
  assert.equal(CLASSIFIER_TASK_IDS.includes('general'), false);
  for (const id of CLASSIFIER_TASK_IDS) assert.ok(TASK_EXAMPLES[id].length >= 5);
});

test('classifier suggests the closest task and records the margin', async () => {
  const classifier = createTaskClassifier({ embed: axisEmbedder(() => unit(axes.indexOf('debugging'))) });
  const result = await classifier.classify('anything');
  assert.equal(result.status, 'suggestion');
  assert.equal(result.taskId, 'debugging');
  assert.ok(result.score > 0.99 && result.margin > 0.5);
  assert.equal(result.ranked.length, axes.length);
});

test('classifier abstains on low similarity, ambiguity and empty input instead of guessing', async () => {
  const far = createTaskClassifier({ embed: axisEmbedder(() => unit(axes.length)) });
  assert.deepEqual((({ status, reason }) => ({ status, reason }))(await far.classify('zzz')), { status: 'abstain', reason: 'low_similarity' });
  const between = createTaskClassifier({ embed: axisEmbedder(() => { const v = unit(0); v[1] = 1; return v; }) });
  const tie = await between.classify('equally close to two tasks');
  assert.equal(tie.status, 'abstain'); assert.equal(tie.reason, 'ambiguous');
  assert.equal((await far.classify('   ')).reason, 'empty');
});

test('only the request text is embedded: code fences are removed and length is bounded', () => {
  assert.equal(classifierText('Fix this\n```js\nconst secret = 1;\n```\nplease'), 'Fix this please');
  assert.equal(classifierText('a'.repeat(5000)).length, DEFAULT_POLICY.maxChars);
  assert.equal(classifierText(null), '');
});

test('example embeddings are computed once and reused between drafts', async () => {
  let calls = 0;
  const embed = async text => { calls++; return mockEmbed(text); };
  const classifier = createTaskClassifier({ embed });
  await classifier.classify('write a function that sorts names');
  const afterFirst = calls;
  await classifier.classify('explain this algorithm');
  assert.equal(calls - afterFirst, 1, 'only the new draft is embedded the second time');
});

test('cosine handles zero vectors', () => {
  assert.equal(cosine([0, 0], [1, 1]), 0);
  assert.ok(Math.abs(cosine([1, 0], [1, 0]) - 1) < 1e-9);
});

test('suggestions are shown only when they add something the rules did not say', async () => {
  const labels = Object.fromEntries(TASKS.map(task => [task.id, task.label]));
  const suggestion = { status: 'suggestion', taskId: 'writing', version: 'v' };
  assert.equal(planSuggestion({ taskId: 'writing' }, suggestion, labels).reason, 'agrees_with_rules');
  assert.equal(planSuggestion({ taskId: 'debugging', corrected: true }, suggestion, labels).reason, 'user_already_chose');
  assert.equal(planSuggestion({ taskId: 'general' }, { status: 'abstain', reason: 'ambiguous' }, labels).show, false);
  const shown = planSuggestion({ taskId: 'general' }, suggestion, labels);
  assert.equal(shown.show, true); assert.equal(shown.rulesFoundNoCue, true); assert.equal(shown.label, labels.writing);
  const differs = planSuggestion({ taskId: 'coding' }, suggestion, labels);
  assert.equal(differs.show, true); assert.equal(differs.rulesFoundNoCue, false);
});

test('the classifier never alters the rules interpretation or help boundary', () => {
  const before = JSON.stringify(interpretTask('Give me hints only for this bug, do not show the fix.'));
  planSuggestion(interpretTask('x'), { status: 'suggestion', taskId: 'coding' }, {});
  assert.equal(JSON.stringify(interpretTask('Give me hints only for this bug, do not show the fix.')), before);
});

test('loader reports missing model files without trying to import or fetch from the network', async () => {
  resetEmbedderForTests();
  const urls = [];
  const result = await loadLocalEmbedder({ fetchImpl: async url => { urls.push(String(url)); return { ok: false }; }, importImpl: () => { throw new Error('must not import'); } });
  assert.equal(result.ok, false); assert.equal(result.code, 'MODEL_NOT_INSTALLED');
  assert.ok(urls.length > 0 && urls.every(url => !/^https?:/.test(url)), 'asset checks only touch extension-local URLs');
  assert.ok(REQUIRED_ASSETS.some(asset => asset.endsWith('model_quantized.onnx')));
});

test('loader returns a sanitized failure and keeps the rules-only path alive', async () => {
  resetEmbedderForTests();
  const result = await loadLocalEmbedder({ fetchImpl: async () => ({ ok: true }), importImpl: async () => { throw new Error('C:\\Users\\private\\path failed'); } });
  assert.equal(result.ok, false); assert.equal(result.code, 'MODEL_LOAD_FAILED');
  assert.doesNotMatch(result.message, /private|Users/, 'the headline message stays generic');
  assert.match(result.detail, /failed/, 'a short local detail is kept for diagnosis');
  assert.ok(result.detail.length <= 220);
  resetEmbedderForTests();
});

test('loader configures offline-only, single-thread local runtime and returns an embed function', async () => {
  resetEmbedderForTests();
  const env = { backends: { onnx: { wasm: {} } } };
  let pipelineArgs;
  const fake = { env, pipeline: async (...args) => { pipelineArgs = args; return async () => ({ data: new Float32Array([1, 0]) }); } };
  const result = await loadLocalEmbedder({ fetchImpl: async () => ({ ok: true }), importImpl: async () => fake });
  assert.equal(result.ok, true);
  assert.equal(env.allowRemoteModels, false); assert.equal(env.allowLocalModels, true);
  assert.equal(env.backends.onnx.wasm.numThreads, 1);
  assert.match(env.backends.onnx.wasm.wasmPaths.wasm, /vendor\/ort-wasm-simd-threaded\.asyncify\.wasm$/);
  assert.equal(pipelineArgs[0], 'feature-extraction');
  assert.deepEqual(Array.from(await result.embed('hello')), [1, 0]);
  resetEmbedderForTests();
});

test('manifest keeps scripts local while optional setup has a bounded download allowance', () => {
  const csp = manifest.content_security_policy.extension_pages;
  assert.match(csp, /script-src 'self' 'wasm-unsafe-eval'/);
  const scripts = csp.split(';').find(part => part.trim().startsWith('script-src'));
  assert.doesNotMatch(scripts, /'unsafe-eval'|https?:/);
  assert.match(csp, /connect-src 'self'/);
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage', 'unlimitedStorage']);
});

test('the optional model is off by default and wired to a deliberate Review plus explicit Use', () => {
  assert.match(html, /<input type="checkbox" id="use-local-model">/);
  assert.doesNotMatch(html, /id="use-local-model"[^>]*checked/);
  assert.match(html, /id="task-suggestion"[^>]*hidden/);
  assert.match(wizard, /void suggestTaskWithModel\(token, prompt, next\.interpretation\)/);
  assert.match(wizard, /use-suggested-task'\)\.addEventListener\('click'/);
  assert.doesNotMatch(wizard, /taskCorrection = \{ id: plan\.taskId/, 'a suggestion is never applied without the Use action');
});
