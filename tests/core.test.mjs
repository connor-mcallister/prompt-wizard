import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { review, interpretTask, fitLabel, sanitizePreferences, LABEL_POLICY } from '../extension/core/review.js';
import { getProviderStatus, buildRemotePreview, requestRemoteReview } from '../extension/core/provider.js';

const config = { effort: 'test', nested: { tools: false } };
function fixture(values = [60, 40, 0, null]) {
  const models = values.map((_, i) => ({ id: `model-${i}`, name: `Model ${i}`, family: `Family ${i}`, configuration: structuredClone(config), availability: 'unknown' }));
  return { snapshotId: 'unit-test-only', models,
    sources: [{ id: 'livebench-2026-10-25', date: '2026-10-25' }],
    performance: values.map((value, i) => ({ id: `record-${i}`, modelId: `model-${i}`, metric: 'coding', value, unit: '0-100', sourceId: 'livebench-2026-10-25', snapshotDate: '2026-10-25', configuration: structuredClone(config), evidenceStatus: 'published_result' })),
  };
}

test('explanation and prose do not inherit a coding ranking', () => {
  assert.equal(interpretTask('Explain why this function is structured this way. I do not want it rewritten.').taskId, 'explain_code');
  assert.equal(interpretTask('What does this function do?').taskId, 'explain_code');
  assert.equal(interpretTask('Fix the typos in my prose.').taskId, 'writing');
  const result = review({ prompt: 'Keep my writing voice while shortening this reflection.' }, fixture());
  assert.equal(result.ranking.length, 0);
  assert.equal(result.evidenceStatus, 'Not enough evidence');
  assert.ok(result.unranked.every(x => x.fitLabel === null && x.score === null));
});

test('task correction changes both interpretation and numerical evidence basis', () => {
  const source = fixture();
  const original = review({ prompt: 'Find the bug in this function.' }, source);
  assert.equal(original.interpretation.taskId, 'debugging');
  assert.equal(original.ranking.length, 3);
  const corrected = review({ prompt: 'Find the bug in this function.', taskOverride: 'explain_code', taskDescription: 'Explain the existing implementation only.' }, source);
  assert.equal(corrected.interpretation.corrected, true);
  assert.equal(corrected.interpretation.summary, 'Explain the existing implementation only.');
  assert.equal(corrected.ranking.length, 0);
  assert.equal(corrected.audit.profile.activeMetrics.length, 0);
  assert.throws(() => review({ prompt: 'x', taskOverride: 'invented' }, source), /Unknown task/);
});

test('a real zero remains Limited fit; missing evidence receives no score or label', () => {
  const result = review({ prompt: 'Debug this function.' }, fixture());
  const zero = result.audit.calculations.find(x => x.modelId === 'model-2');
  assert.equal(zero.score, 0);
  assert.equal(zero.fitLabel, 'Limited fit');
  assert.equal(result.unranked.find(x => x.modelId === 'model-3').fitLabel, null);
  assert.equal(result.audit.missingEvidence.length, 1);
});

test('absolute provisional bands do not assign Very strong fit to the winner', () => {
  const result = review({ prompt: 'Debug this function.' }, fixture([60, 50, 49]));
  assert.equal(result.ranking[0].rank, 1);
  assert.equal(result.ranking[0].fitLabel, 'Moderate fit');
  assert.equal(fitLabel(84.999), 'Strong fit');
  assert.equal(fitLabel(85), 'Very strong fit');
  assert.equal(fitLabel(null), null);
  assert.equal(fitLabel(50, false), null);
  assert.equal(LABEL_POLICY.status, 'provisional_unvalidated');
});

test('all candidates use the same pinned metric and complete category record', () => {
  const source = fixture([60, 50]);
  source.performance[1].metric = 'reasoning';
  source.performance.push({ ...source.performance[0], id: 'wrong-release', modelId: 'model-1', snapshotDate: '2026-11-01', value: 99 });
  const result = review({ prompt: 'Debug this function.' }, source);
  assert.equal(result.ranking.length, 1);
  assert.equal(result.audit.profile.activeMetrics[0].weight, 1);
  assert.equal(result.unranked[0].modelId, 'model-1');
  assert.equal(result.audit.calculations[0].formula, '(60 × 1) / 1 = 60');
});

test('configuration differences, duplicate values, out-of-range and simulated records cannot score', () => {
  const source = fixture([60, 50, 40, 30]);
  source.performance[0].configuration.nested.tools = true;
  source.performance.push({ ...source.performance[1], id: 'duplicate' });
  source.performance[2].value = 101;
  source.performance[3].simulation = true;
  const result = review({ prompt: 'Debug this function.' }, source);
  assert.equal(result.ranking.length, 0);
  assert.equal(result.unranked.length, 4);
  assert.ok(result.unranked.every(x => x.evidenceStatus === 'Not enough evidence'));
});

test('ISO dates preserve the pinned day; incorrect metric units cannot score', () => {
  const source = fixture([60, 50]);
  source.performance[0].snapshotDate = '2026-10-25T00:00:00.000Z';
  source.performance[1].unit = 'percentile';
  const result = review({ prompt: 'Debug this function.' }, source);
  assert.equal(result.ranking[0].score, 60);
  assert.equal(result.unranked.length, 1);
});

test('family display retains a whole exact variant and preserves ties at cutoff', () => {
  const source = fixture([90, 85, 80, 80, 95]);
  source.models[4].family = 'Family 0';
  const result = review({ prompt: 'Debug this function.' }, source);
  assert.equal(result.ranking[0].modelId, 'model-4');
  assert.deepEqual(result.ranking.map(x => x.rank), [1, 2, 3, 3]);
  assert.equal(result.ranking.length, 4);
  assert.equal(result.audit.calculations.find(x => x.modelId === 'model-0').exactRank, 2);
});

test('explicit exclusions change eligibility, while unsupported priorities do not manufacture scores', () => {
  const source = fixture([60, 50]);
  const result = review({ prompt: 'Debug this function.', preferences: { excludedFamilies: ['Family 0'], priority: 'cost' } }, source);
  assert.equal(result.ranking[0].modelId, 'model-1');
  assert.equal(result.ranking[0].score, 50);
  assert.equal(result.audit.filters[0].included, false);
  assert.ok(result.limitations.some(x => /Cost preference is recorded but not scored/.test(x)));
  const strict = review({ prompt: 'Debug this function.', preferences: { requireVerifiedFree: true } }, source);
  assert.equal(strict.ranking.length, 0);
  assert.ok(strict.audit.filters.every(x => x.rule === 'require_verified_free'));
});

test('current family and website labels do not establish exact model identity', () => {
  const source = fixture();
  assert.equal(review({ prompt: 'Debug this function.', currentModel: 'Family 0' }, source).currentModel.matchedModelId, null);
  assert.equal(review({ prompt: 'Debug this function.', currentModel: 'ChatGPT', context: { product: 'ChatGPT' } }, source).currentModel.matchedModelId, null);
  const exact = review({ prompt: 'Debug this function.', currentModel: 'model-0' }, source).currentModel;
  assert.equal(exact.matchedModelId, 'model-0');
  assert.equal(exact.identityStatus, 'user_supplied');
  assert.equal(exact.result.score, 60);
  assert.equal(review({ prompt: 'Debug this function.', currentModel: { id: 'model-0', configuration: { effort: 'different' } } }, source).currentModel.matchedModelId, null);
});

test('suggestions remain optional, have proposed effects, and never mutate the prompt', () => {
  const prompt = 'Write a summary showing why our preferred option is obviously the best.';
  const input = { prompt, preferences: { offerFormat: false, offerContext: false } };
  const before = structuredClone(input);
  const source = fixture();
  const sourceBefore = structuredClone(source);
  const result = review(input, source);
  assert.deepEqual(input, before);
  assert.deepEqual(source, sourceBefore);
  assert.equal(result.audit.input.prompt, prompt);
  assert.ok(result.questions.some(q => q.id === 'intent'));
  assert.ok(result.suggestions.some(s => s.id === 'assumptions'));
  assert.ok(result.suggestions.every(s => s.testStatus === 'not_tested' && s.operation === 'append'));
  assert.ok(!result.suggestions.some(s => s.id === 'format' || s.id === 'context'));
});

test('preference whitelist cannot persist prompt text, inferred traits or API permission', () => {
  const settings = sanitizePreferences({ prompt: 'secret', remoteConsent: true, inferredTrait: 'x', offerFormat: false, priority: 'ethics', excludedFamilies: ['A', 'A', 3] });
  assert.equal('prompt' in settings, false);
  assert.equal('remoteConsent' in settings, false);
  assert.equal(settings.offerFormat, false);
  assert.equal(settings.priority, 'performance');
  assert.deepEqual(settings.excludedFamilies, ['A']);
});

test('empty prompts fail safely and an empty reference set remains usable for prompt help', () => {
  assert.throws(() => review({ prompt: '  ' }, fixture()), /Add a draft/);
  const result = review({ prompt: 'Debug this function.' }, {});
  assert.equal(result.ranking.length, 0);
  assert.ok(result.suggestions.length > 0);
  assert.ok(result.limitations.some(x => /Reference model collection is empty/.test(x)));
});

test('bundled coding shortlist agrees with supplied published snapshot values and ties', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
  const result = review({ prompt: 'Find the bug in this function and suggest the smallest change that fixes it.' }, snapshot);
  assert.deepEqual(result.ranking.map(x => [x.modelId, x.score, x.rank]), [
    ['claude-fable-5.1', 97.7, 1], ['deepseek-v4.1-flash-1017', 96, 2], ['gpt-6.1-sol', 96, 2],
  ]);
  assert.equal(result.audit.calculations.length, 20);
  assert.equal(result.audit.sources.length, 1);
  assert.ok(result.audit.calculations.every(x => x.evidenceRecords[0].evidenceStatus === 'published_result'));
  assert.ok(result.audit.sources[0].metadata['Weight discrepancy']);
  assert.equal(result.audit.profile.activeMetrics[0].weight, 1);
});

test('remote previews expose the exact request and no provider is assumed', async () => {
  const preview = buildRemotePreview({ prompt: 'private draft', taskId: 'writing', context: 'deliberately added', preferences: { prompt: 'unwanted' }, history: 'never included' });
  assert.equal(getProviderStatus().configured, false);
  assert.equal(preview.service.configured, false);
  assert.equal(preview.payload.additionalContext, 'deliberately added');
  assert.equal(preview.exactRequest.includes('never included'), false);
  assert.equal(preview.exactRequest.includes('unwanted'), false);
  assert.deepEqual(await requestRemoteReview(preview), { status: 'cancelled', sent: false, message: 'No remote request was authorized.' });
  assert.equal((await requestRemoteReview(preview, { confirmed: true })).status, 'unavailable');
});

test('a future adapter requires explicit send and matching preview; failures preserve local flow', async () => {
  let calls = 0;
  const provider = { id: 'test-adapter', name: 'Declared test adapter', review: async payload => { calls++; return { wording: payload.prompt }; } };
  const preview = buildRemotePreview({ prompt: 'draft' }, provider);
  assert.equal((await requestRemoteReview(preview, { provider })).sent, false);
  assert.equal(calls, 0);
  const result = await requestRemoteReview(preview, { provider, confirmed: true });
  assert.equal(calls, 1);
  assert.equal(result.status, 'suggestion');
  preview.payload.prompt = 'changed after preview';
  await assert.rejects(requestRemoteReview(preview, { provider, confirmed: true }), /changed after preview/);
  const failed = { ...provider, review: async () => { throw new Error('Declared test failure'); } };
  const failure = await requestRemoteReview(buildRemotePreview({ prompt: 'original' }, failed), { provider: failed, confirmed: true });
  assert.equal(failure.status, 'failed');
  assert.equal(failure.sent, true);
});

test('stopped remote results are not returned as usable assistance', async () => {
  const controller = new AbortController();
  const provider = { id: 'test-adapter', name: 'Declared test adapter', review: async () => { controller.abort(); return 'late result'; } };
  const result = await requestRemoteReview(buildRemotePreview({ prompt: 'draft' }, provider), { provider, confirmed: true, signal: controller.signal });
  assert.equal(result.status, 'stopped');
  assert.equal(result.sent, true);
  assert.equal('value' in result, false);
});
