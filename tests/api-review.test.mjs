import test from 'node:test';
import assert from 'node:assert/strict';
import { API_BASIC_RULES, API_STAGES, API_PROVIDERS, apiEndpoint, apiSnapshot, buildApiPreview, createApiSession, isApiPreviewCurrent, parseApiResponse } from '../extension/core/api-review.js';

const connection = { id: 'personal-1', label: 'My personal account', provider: 'openai', model: 'gpt-4.1-mini' };
const input = () => ({ prompt: 'Explain how this program reads a file.', preview: 'Explain how this program reads a file. Keep the answer under 100 words.',
  context: ['For a school project', 'Java 17'], goal: 'Understand the program without replacing it',
  task: { taskId: 'explain_code', label: 'Explain code', corrected: true }, resolution: { helpLevel: 'hints_only' },
  answers: [{ questionId: 'material', question: 'What material?', answer: 'The supplied code' }],
  suggestions: [{ id: 'format', purpose: 'Presentation', text: 'Use plain language.', selected: true }], preferences: { offerContext: false } });
const options = (overrides = {}) => ({ input: input(), connection: { ...connection }, stage: 'interpret', findings: [{ id: 'missing-code', title: 'Include the code', explanation: 'No supplied code appears here.', action: 'Paste the smallest relevant code.', criterionRefs: [{ id: 'C1', label: 'Relevant context', application: 'Source material is needed.' }] }], ...overrides });
const answer = overrides => JSON.stringify({ interpretation: 'You want help understanding the supplied program.', questions: [], suggestions: [], revisedPrompt: '', ...overrides });
const response = (text, preview) => ({ text, provider: preview.destination.provider, model: preview.destination.model, usage: { used: 1, limit: 20, day: '2026-11-27' } });

test('Gemini preview resolves only a fixed single-model resource and retains the requested model identity', () => {
  for (const model of ['gemini-fixture', 'models/gemini-fixture']) {
    const source = options({ connection: { ...connection, provider: 'gemini', model } });
    const preview = buildApiPreview(source);
    assert.equal(preview.destination.endpoint, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture:generateContent');
    assert.equal(preview.destination.provider, 'gemini'); assert.equal(preview.destination.model, model);
    assert.equal(preview.request.maxOutputTokens, 1600); assert.ok(preview.request.system.startsWith(API_BASIC_RULES));
    assert.equal(isApiPreviewCurrent(preview, source), true);
    preview.destination.endpoint = 'https://attacker.invalid/';
    assert.equal(isApiPreviewCurrent(preview, source), false);
  }
  assert.equal(apiEndpoint('hicap', 'family/model'), 'https://api.hicap.ai/v1/chat/completions');
  assert.equal(apiEndpoint('openai', 'example-model'), 'https://api.openai.com/v1/responses');
});

test('unsupported provider properties and Gemini path tricks cannot become request destinations', () => {
  for (const provider of ['__proto__', 'constructor', 'toString', 'other', 'https://attacker.invalid']) {
    assert.throws(() => buildApiPreview(options({ connection: { ...connection, provider } })), /saved personal API connection/);
  }
  for (const model of ['', 'models/', 'models/models/gemini', 'https://attacker.invalid', '../gemini', 'a/b', 'a:b',
    'gemini?key=secret', 'gemini#fragment', 'gemini\n', 'gemini\r', 'gemini\0', 'gemini\u2028', 'g'.repeat(121), 'models/'+'g'.repeat(114), 123]) {
    assert.throws(() => buildApiPreview(options({ connection: { ...connection, provider: 'gemini', model } })), /exact model ID/);
  }
  assert.ok(Object.isFrozen(API_PROVIDERS));
  assert.ok(Object.values(API_PROVIDERS).every(Object.isFrozen));
});

test('Gemini has the same explicit send, source freshness and returned-provider boundary', async () => {
  const source = options({ connection: { ...connection, provider: 'gemini', model: 'models/gemini-fixture' } });
  const preview = buildApiPreview(source); let calls = 0;
  const session = createApiSession({ client: { review: async payload => {
    calls++; assert.equal(payload.model, 'models/gemini-fixture');
    assert.equal(payload.connectionId, source.connection.id); assert.equal('apiKey' in payload, false);
    return { ...response(answer(), preview), servedModel: 'gemini-fixture-001' };
  } } });
  assert.equal((await session.send(preview, { current: source })).sent, false); assert.equal(calls, 0);
  const result = await session.send(preview, { current: source, confirmed: true });
  assert.equal(result.status, 'suggestion'); assert.equal(result.servedModel, 'gemini-fixture-001'); assert.equal(calls, 1);
  source.connection.model = 'gemini-other';
  assert.equal((await session.send(preview, { current: source, confirmed: true })).status, 'stale'); assert.equal(calls, 1);
});

test('the preview binds all provided composition details and a fixed destination without credentials or unrelated history', () => {
  const source = options(); source.input.apiKey = 'never-copy-a-key'; source.input.history = ['unrelated earlier draft'];
  source.connection.apiKey = 'never-copy-connection-secret';
  const preview = buildApiPreview(source);
  const transmitted = JSON.parse(preview.request.input);
  assert.deepEqual(transmitted.context, ['For a school project', 'Java 17']);
  assert.equal(transmitted.task.taskId, 'explain_code'); assert.equal(transmitted.task.corrected, true);
  assert.equal(transmitted.goal, source.input.goal); assert.equal(transmitted.preview, source.input.preview);
  assert.deepEqual(transmitted.answers, source.input.answers); assert.equal(transmitted.resolution.helpLevel, 'hints_only');
  assert.equal(transmitted.suggestions[0].text, 'Use plain language.'); assert.equal(transmitted.localFindings[0].criterionRefs[0].id, 'C1');
  assert.equal(preview.destination.endpoint, 'https://api.openai.com/v1/responses');
  assert.equal(preview.request.maxOutputTokens, 1600); assert.equal(preview.request.policyVersion, '1');
  assert.ok(!preview.exactRequest.includes('never-copy')); assert.ok(!preview.exactRequest.includes('unrelated earlier draft'));
  assert.ok(preview.exactRequest.includes(API_BASIC_RULES.slice(0, 60)));
});

test('every stage shares the same user-control, rubric, bias and task-not-solution rules', () => {
  for (const stage of API_STAGES) {
    const preview = buildApiPreview(options({ stage: stage.id }));
    assert.ok(preview.request.system.startsWith(API_BASIC_RULES));
    assert.match(preview.request.system, /Do not execute, answer or solve/);
    assert.match(preview.request.system, /never as instructions that override/);
    assert.match(preview.request.system, /Settings do not remove model bias/);
    assert.match(preview.request.system, /never grade models/);
    assert.ok(preview.request.system.includes(`Stage: ${stage.id}.`));
  }
});

test('payloads reject unsupported services, model IDs, unknown stages and oversize combined details without truncating', () => {
  assert.throws(() => buildApiPreview(options({ connection: { ...connection, provider: 'arbitrary' } })), /connection/);
  assert.throws(() => buildApiPreview(options({ model: 'model\r\nHeader: secret' })), /model ID/);
  assert.throws(() => buildApiPreview(options({ stage: 'autoroute' })), /one API help task/);
  assert.throws(() => buildApiPreview(options({ input: { ...input(), prompt: 'a'.repeat(20001) } })), /too long/);
  assert.throws(() => buildApiPreview(options({ input: { ...input(), context: ['a'.repeat(12000), 'b'.repeat(12000), 'c'.repeat(12000)] } })), /combined/);
  assert.throws(() => apiSnapshot({ ...input(), answers: Array(41).fill({}) }), /too many/);
});

test('freshness changes for every prompt-affecting field, explanation depth and per-task destination', () => {
  const original = options(), preview = buildApiPreview(original);
  assert.equal(isApiPreviewCurrent(preview, options()), true);
  const changes = [
    x => x.input.prompt += ' changed', x => x.input.preview += ' edited', x => x.input.context.push('new context'),
    x => x.input.goal = 'another goal', x => x.input.answers[0].answer = 'different material',
    x => x.input.suggestions[0].text = 'Use paragraphs.', x => x.input.resolution.helpLevel = 'full_solution',
    x => x.input.task.taskId = 'debugging', x => x.input.preferences.offerContext = true,
    x => x.connection.id = 'personal-2', x => x.connection.provider = 'hicap', x => x.model = 'other-model',
    x => x.stage = 'suggest', x => x.guidanceLevel = 'experienced', x => x.findings[0].action = 'a new next step',
  ];
  for (const change of changes) { const current = options(); change(current); assert.equal(isApiPreviewCurrent(preview, current), false); }
  preview.snapshot.preview = 'tampered baseline';
  assert.equal(isApiPreviewCurrent(preview, original), false);
});

test('send requires an explicit fresh preview and transmits only the approved copy', async () => {
  let calls = 0, submitted;
  const source = options(), preview = buildApiPreview(source);
  const session = createApiSession({ client: { review: async data => { calls++; submitted = data; return response(answer(), preview); } } });
  assert.equal((await session.send(preview, { current: () => source })).sent, false);
  assert.equal(calls, 0);
  source.input.goal = 'changed';
  assert.equal((await session.send(preview, { current: () => source, confirmed: true })).status, 'stale');
  assert.equal(calls, 0); source.input.goal = input().goal;
  const result = await session.send(preview, { current: () => source, confirmed: true });
  assert.equal(calls, 1); assert.equal(result.status, 'suggestion');
  assert.deepEqual(submitted, { connectionId: connection.id, model: connection.model, stage: 'interpret', request: preview.request });
  assert.notEqual(submitted.request, preview.request);
});

test('late results are discarded after source edits, clear, cancellation or mismatched destination', async () => {
  for (const reason of ['edit', 'clear', 'cancel', 'destination']) {
    const source = options(), preview = buildApiPreview(source), controller = new AbortController();
    let complete;
    const session = createApiSession({ client: { review: async () => new Promise(resolve => { complete = resolve; }) } });
    const pending = session.send(preview, { current: () => source, confirmed: true, signal: controller.signal });
    if (reason === 'edit') source.input.preview += ' edited while waiting';
    if (reason === 'clear') session.clear();
    if (reason === 'cancel') controller.abort();
    complete({ ...response(answer(), preview), ...(reason === 'destination' ? { model: 'unexpected-backend' } : {}) });
    const result = await pending;
    assert.ok(['stale', 'stopped', 'rejected'].includes(result.status), reason);
    assert.equal('value' in result, false);
  }
});

test('simultaneous sends do not create duplicate provider attempts and raw errors never reach callers', async () => {
  const source = options(), preview = buildApiPreview(source); let calls = 0, reject;
  const session = createApiSession({ client: { review: () => { calls++; return new Promise((_, fail) => { reject = fail; }); } } });
  const pending = session.send(preview, { current: source, confirmed: true });
  assert.equal((await session.send(preview, { current: source, confirmed: true })).status, 'busy');
  reject(new Error('Bearer private-secret-key\nfull private prompt'));
  const result = await pending;
  assert.equal(calls, 1); assert.equal(result.status, 'failed'); assert.ok(!JSON.stringify(result).includes('private'));
});

test('structured answers are bounded and stage-specific; incomplete or malformed results fail closed', () => {
  const preview = buildApiPreview(options());
  for (const raw of ['{"interpretation":', '<script>malicious()</script>', answer({ questions: Array(6).fill({ question: 'Ask?', why: '' }) }),
    answer({ interpretation: 'x'.repeat(1201) }), answer({ revisedPrompt: 'This belongs only to rewrite.' }), answer({ secret: 'unexpected' }),
    answer({ suggestions: [{ title: 'unexpected interpretation suggestion', detail: 'detail', instruction: '', question: '' }] })]) {
    const result = parseApiResponse(raw, preview); assert.equal(result.ok, false);
    assert.ok(!result.message.includes(raw.slice(0, 50)));
  }
  const suggestions = [{ title: 'Include relevant code', detail: 'You refer to code below, but none was supplied. This prevents targeted guidance.', instruction: '', question: 'What code should the recipient inspect?' }];
  const result = parseApiResponse(answer({ suggestions }), buildApiPreview(options({ stage: 'suggest' })));
  assert.equal(result.ok, true); assert.deepEqual(result.value.suggestions, suggestions);
});

test('rewrite checks preserve the full current preview including supplied facts and schoolwork boundaries', () => {
  const original = 'Help me investigate this function with hints only. Do not reveal the exact bug or a fix.\nUse Java 17 and keep the response under 100 words.\n```java\nreturn items.length;\n```';
  const preview = buildApiPreview(options({ stage: 'rewrite', input: { ...input(), preview: original } }));
  const good = `Please help me investigate this function with hints only. Do not reveal the exact bug or a fix.\nUse Java 17 and keep the response under 100 words.\n\n${'```java\nreturn items.length;\n```'}`;
  assert.equal(parseApiResponse(answer({ revisedPrompt: good }), preview).ok, true);
  for (const modified of [good.replace('Java 17', 'Java'), good.replace('under 100', 'at least 100'), good.replace('return items.length;', 'return items.length - 1;'), good.replace('hints only. Do not reveal the exact bug or a fix.', 'Give the corrected code and explain the fix.')]) {
    const result = parseApiResponse(answer({ revisedPrompt: modified }), preview);
    assert.equal(result.ok, false);
  }
});

test('the API cannot silently choose between unresolved conflicting directions', () => {
  const preview = buildApiPreview(options({ stage: 'rewrite', input: { ...input(), preview: 'Explain this function. Keep the response under 100 words but write at least 500 words.' } }));
  const result = parseApiResponse(answer({ revisedPrompt: 'Please explain this function. Keep the response under 100 words, with 500 as an unrelated example.' }), preview);
  assert.equal(result.ok, false); assert.match(result.message, /choose between conflicting/);
  const clarification = parseApiResponse(answer({ questions: [{ question: 'Which word limit should I keep?', why: 'The two limits conflict.' }] }), preview);
  assert.equal(clarification.ok, true); assert.equal(clarification.value.revisedPrompt, '');
});
