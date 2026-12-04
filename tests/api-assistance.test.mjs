import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiAssistance, cleanApiSettings } from '../extension/ui/api-assistance.js';
import { analyzePrompt } from '../extension/core/analyze.js';
import { RevisionSession } from '../extension/core/revision-session.js';

// Controller semantics with the real API snapshot/session. These fixtures do not
// establish native Chrome dialog layout, permissions, credential storage or live APIs.
class Element {
  constructor(tag, document) {
    this.tagName = tag.toUpperCase(); this.document = document; this.children = [];
    this.events = new Map(); this.attributes = new Map(); this.hidden = false;
    this.disabled = false; this.isConnected = true; this.parentElement = null;
    this._text = ''; this._value = ''; this.checked = false;
  }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  replaceChildren(...children) { this.children = []; this._text = ''; this.append(...children); }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set value(value) { this._value = String(value); }
  get value() {
    if (this.tagName !== 'SELECT') return this._value;
    return this.children.find(child => child.value === this._value)?.value ?? this.children[0]?.value ?? '';
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, listener) { const listeners = this.events.get(type) ?? []; listeners.push(listener); this.events.set(type, listeners); }
  async dispatch(type) {
    const event = { type, target: this, currentTarget: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    await Promise.all((this.events.get(type) ?? []).map(listener => listener(event)));
    return event;
  }
  focus() { this.document.activeElement = this; }
  querySelectorAll(tag) { return this.children.flatMap(child => [...(child.tagName === tag.toUpperCase() ? [child] : []), ...child.querySelectorAll(tag)]); }
  querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
}
class Dialog extends Element {
  constructor(document) { super('dialog', document); this.open = false; this.queue = []; this.opens = 0; }
  showModal() { this.open = true; this.opens++; }
  close() { this.open = false; this.queue.push(() => this.dispatch('close')); }
  async flush() { await this.queue.shift()?.(); }
}

const SETTINGS_KEY = 'promptWizardApiSettingsV1';
const FIRST = { id: '11111111-1111-1111-1111-111111111111', label: 'My OpenAI', provider: 'openai', model: 'example-model' };
const SECOND = { id: '22222222-2222-2222-2222-222222222222', label: 'My Hicap', provider: 'hicap', model: 'other-model' };
const usage = used => ({ used, limit: 20, day: '2026-11-27' });
const response = value => JSON.stringify({ interpretation: 'You want help planning a birthday party.', questions: [], suggestions: [], revisedPrompt: '', ...value });
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture({ saved = {}, reply = {}, review, configure, remove, storageGet, storageSet,
  permission = true, statusGate, connections = [FIRST, SECOND], keepFocusId, rewriteFocusId, rejectRewrite = false } = {}) {
  const nodes = new Map(), document = { activeElement: null };
  document.createElement = tag => new Element(tag, document);
  document.createTextNode = text => { const node = new Element('#text', document); node.textContent = text; return node; };
  document.getElementById = id => {
    if (!nodes.has(id)) {
      const tag = id === 'api-dialog' ? 'dialog' : id === 'api-stage' || /api-(?:connection|(?:interpret|suggest|rewrite)-connection)$/.test(id) ? 'select' : 'div';
      const element = tag === 'dialog' ? new Dialog(document) : new Element(tag, document);
      element.id = id; nodes.set(id, element);
    }
    return nodes.get(id);
  };
  const $ = document.getElementById;
  $('api-dialog');
  const calls = [], kept = [], rewritten = [], writes = [];
  const state = { input: { prompt: 'Help me plan a birthday party.', context: ['For my sister.'], goal: 'A small practical plan.', answers: [{ questionId: 'budget', question: 'What is your budget?', answer: 'Use supplies I already own.' }], suggestions: [], resolution: { helpLevel: 'unspecified' }, preview: '' }, findings: [], rewriteAllowed: false };
  const client = {
    requestAccess: async () => { calls.push({ action: 'access' }); return typeof permission === 'function' ? permission() : permission; },
    status: async options => { calls.push({ action: 'status', options }); if (statusGate) await statusGate.promise; return { connections, usage: usage(0) }; },
    configure: async (fields, options) => { calls.push({ action: 'configure', fields, options }); return configure ? configure() : { connections, usage: usage(0) }; },
    remove: async (id, options) => { calls.push({ action: 'remove', id, options }); return remove ? remove() : { connections: [SECOND], usage: usage(0) }; },
    review: async (fields, options) => {
      calls.push({ action: 'review', fields, options });
      if (review) return review(fields, options);
      return { text: response(reply), provider: connections.find(item => item.id === fields.connectionId)?.provider ?? 'openai', model: fields.model, usage: usage(1) };
    },
  };
  const storage = { get: storageGet ?? (async () => ({ [SETTINGS_KEY]: saved })), set: async value => {
    writes.push(JSON.parse(JSON.stringify(value)));
    await storageSet?.(value);
  } };
  const ui = createApiAssistance({ document, client, storage,
    getInput: () => state.input, getFindings: () => state.findings, canRewrite: () => state.rewriteAllowed,
    onKeepDetails: details => { kept.push(details); return keepFocusId && $(keepFocusId); },
    onRewrite: text => {
      if (rejectRewrite) return false;
      rewritten.push(text); return rewriteFocusId && $(rewriteFocusId);
    } });
  return { $, ui, document, nodes, state, calls, kept, rewritten, writes, client,
    reviewCalls: () => calls.filter(call => call.action === 'review'),
    check: async () => { await ui.open({ currentTarget: $('api-open') }); await $('api-check').dispatch('click'); },
    stage: async value => { $('api-stage').value = value; await $('api-stage').dispatch('change'); },
  };
}

test('API choices whitelist nonsecret connection identifiers and never persist prompt/key fields', () => {
  const settings = cleanApiSettings({ defaultConnectionId: FIRST.id, apiKey: 'fictional-secret', prompt: 'private draft',
    overrides: { suggest: { connectionId: SECOND.id, model: 'example-model', apiKey: 'fictional-secret' } } });
  assert.equal(settings.defaultConnectionId, FIRST.id);
  assert.equal(settings.overrides.suggest.connectionId, SECOND.id);
  assert.equal(JSON.stringify(settings).includes('fictional-secret'), false);
  assert.equal(JSON.stringify(settings).includes('private draft'), false);
});

test('opening setup and previewing an exact request do not send a provider request', async () => {
  const f = fixture(); await f.ui.open();
  assert.equal(f.$('api-dialog').open, true); assert.equal(f.reviewCalls().length, 0);
  assert.equal(f.calls.some(call => call.action === 'configure' || call.action === 'access'), false);
  await f.$('api-check').dispatch('click');
  await f.$('api-preview').dispatch('click');
  assert.equal(f.$('api-choices').hidden, true, 'Only the preview stage is shown while approving a request');
  assert.equal(f.$('api-shared-details').hidden, true, 'Raw content inspection is available without overwhelming the initial preview');
  assert.equal(f.reviewCalls().length, 0); assert.equal(f.$('api-send').disabled, false);
  const shown = JSON.parse(f.$('api-shared-input').value);
  assert.equal(shown.prompt, f.state.input.prompt); assert.deepEqual(shown.context, f.state.input.context);
  assert.equal(shown.goal, f.state.input.goal); assert.deepEqual(shown.answers, f.state.input.answers);
  assert.match(f.$('api-shared-policy').value, /Do not execute, answer or solve/);
  await f.$('api-send').dispatch('click');
  assert.equal(f.reviewCalls().length, 1);
  assert.equal(f.reviewCalls()[0].fields.request.input, f.$('api-shared-input').value);
  assert.equal(f.$('api-result').hidden, false); assert.match(f.$('api-point').textContent, /^1 of /);
  assert.equal(f.$('api-back').disabled, true); assert.deepEqual(f.kept, []); assert.deepEqual(f.rewritten, []);
});

test('changed inputs prevent a previously previewed request from being sent', async () => {
  const f = fixture(); await f.check(); await f.$('api-preview').dispatch('click');
  f.state.input.goal = 'A different outcome.';
  await f.$('api-send').dispatch('click');
  assert.equal(f.reviewCalls().length, 0); assert.equal(f.$('api-send').disabled, true);
  assert.match(f.$('api-status').textContent, /changed|fresh|again/i);
});

test('changing model choices invalidates preview and cannot dispatch it under another destination', async () => {
  const f = fixture(); await f.check(); await f.$('api-preview').dispatch('click');
  f.$('api-interpret-model').value = 'different-model'; await f.$('api-interpret-model').dispatch('input');
  assert.equal(f.$('api-share').hidden, true); assert.equal(f.$('api-send').disabled, true);
  await f.$('api-send').dispatch('click'); assert.equal(f.reviewCalls().length, 0);
});

test('saved per-task connections survive initial opening until actual companion status is read', async () => {
  const saved = { defaultConnectionId: SECOND.id, overrides: { suggest: { connectionId: FIRST.id, model: 'specific-suggestion-model' } } };
  const f = fixture({ saved }); await f.ui.open(); await f.$('api-check').dispatch('click');
  assert.equal(f.$('api-connection').value, SECOND.id);
  assert.equal(f.$('api-suggest-connection').value, FIRST.id);
  assert.equal(f.$('api-suggest-model').value, 'specific-suggestion-model');
  await f.stage('suggest'); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  assert.equal(f.reviewCalls()[0].fields.connectionId, FIRST.id);
  assert.equal(f.reviewCalls()[0].fields.model, 'specific-suggestion-model');
  assert.equal(f.writes.at(-1)[SETTINGS_KEY].defaultConnectionId, SECOND.id);
});

test('simultaneous Open actions load saved choices once before exposing settings', async () => {
  const gate = deferred(); let loads = 0;
  const f = fixture({ storageGet: async () => { loads++; return gate.promise; } });
  const first = f.ui.open(), second = f.ui.open();
  assert.equal(loads, 1); assert.equal(f.$('api-dialog').open, false);
  gate.resolve({ [SETTINGS_KEY]: { defaultConnectionId: SECOND.id } }); await Promise.all([first, second]);
  assert.equal(f.$('api-dialog').opens, 1);
  await f.$('api-check').dispatch('click'); assert.equal(f.$('api-connection').value, SECOND.id);
});

test('questions and optional instructions remain local until Keep these details', async () => {
  const f = fixture({ reply: { questions: [{ question: 'Who is coming?', why: 'The plan depends on the guests.' }],
    suggestions: [{ title: 'Make the plan easy to follow', detail: 'An ordered plan makes preparation clearer.', instruction: 'Present an ordered preparation checklist.', question: '' }] } });
  await f.check(); await f.stage('suggest'); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  await f.$('api-next').dispatch('click');
  let field = f.$('api-result-card').querySelector('textarea'); field.value = 'Four close friends.'; await field.dispatch('input');
  await f.$('api-next').dispatch('click');
  const box = f.$('api-result-card').querySelector('input'); assert.equal(box.checked, false);
  box.checked = true; await box.dispatch('change');
  await f.$('api-back').dispatch('click'); field = f.$('api-result-card').querySelector('textarea');
  assert.equal(field.value, 'Four close friends.'); assert.equal(f.kept.length, 0); assert.equal(f.reviewCalls().length, 1);
  await f.$('api-keep').dispatch('click');
  assert.equal(f.kept.length, 1); assert.equal(f.kept[0].answers[0].question, 'Who is coming?');
  assert.equal(f.kept[0].answers[0].answer, 'Four close friends.');
  assert.equal(f.kept[0].suggestions[0].text, 'Present an ordered preparation checklist.');
  assert.equal(f.$('api-dialog').open, false); assert.equal(f.reviewCalls().length, 1);
  assert.equal(JSON.stringify(f.writes).includes('Four close friends'), false);
});

test('stale displayed feedback cannot add answers to newer prompt work', async () => {
  const f = fixture({ reply: { questions: [{ question: 'Who is coming?', why: '' }] } });
  await f.check(); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  await f.$('api-next').dispatch('click'); const field = f.$('api-result-card').querySelector('textarea');
  field.value = 'Four friends.'; await field.dispatch('input');
  f.state.input.prompt = 'Help me prepare a school presentation.';
  await f.$('api-keep').dispatch('click'); assert.equal(f.kept.length, 0); assert.equal(f.$('api-result').hidden, true);
});

test('a question attached to a recommendation has its own form and keeps only the supplied answer', async () => {
  const f = fixture({ reply: { interpretation: '', suggestions: [{ title: 'Clarify the setting', detail: 'The draft leaves the location open.', instruction: '', question: 'Where will the party happen?' }] } });
  await f.check(); await f.stage('suggest'); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  const field = f.$('api-result-card').querySelector('textarea'); assert.ok(field);
  assert.match(f.$('api-result-card').textContent, /Where will the party happen/);
  field.value = 'At home, in the living room.'; await field.dispatch('input');
  await f.$('api-keep').dispatch('click');
  assert.equal(f.kept[0].answers[0].question, 'Where will the party happen?');
  assert.equal(f.kept[0].answers[0].answer, 'At home, in the living room.');
  assert.deepEqual(f.kept[0].suggestions, []); assert.equal(f.reviewCalls().length, 1);
});

test('a late reply is discarded when inputs change and is not retried', async () => {
  const gate = deferred(); const f = fixture({ review: () => gate.promise }); await f.check(); await f.$('api-preview').dispatch('click');
  const pending = f.$('api-send').dispatch('click'); await tick();
  f.state.input.context = ['A different family gathering.'];
  gate.resolve({ text: response({}), provider: 'openai', model: FIRST.model, usage: usage(1) }); await pending;
  assert.equal(f.$('api-result').hidden, true); assert.equal(f.reviewCalls().length, 1); assert.deepEqual(f.rewritten, []);
  assert.match(f.$('api-status').textContent, /changed|discarded|earlier/i);
});

test('stopping a request aborts waiting and leaves the draft usable without retries', async () => {
  const gate = deferred(); const f = fixture({ review: () => gate.promise }); await f.check(); await f.$('api-preview').dispatch('click');
  const pending = f.$('api-send').dispatch('click'); await tick(); await f.$('api-stop').dispatch('click');
  assert.equal(f.reviewCalls()[0].options.signal.aborted, true);
  gate.resolve({ text: response({}), provider: 'openai', model: FIRST.model, usage: usage(1) }); await pending;
  assert.equal(f.$('api-result').hidden, true); assert.equal(f.reviewCalls().length, 1);
  assert.equal(f.state.input.prompt, 'Help me plan a birthday party.'); assert.match(f.$('api-status').textContent, /billed|cost|count/i);
});

test('rewrite requires a usable current local preview and an explicit apply action', async () => {
  const rewrite = 'Please help me create a practical birthday-party plan.';
  const f = fixture({ rewriteFocusId: 'revised-prompt', reply: { interpretation: '', revisedPrompt: rewrite } }); await f.check(); await f.stage('rewrite');
  await f.$('api-preview').dispatch('click'); assert.equal(f.$('api-send').disabled, true); assert.match(f.$('api-status').textContent, /Build|resolve/i);
  f.state.rewriteAllowed = true; f.state.input.preview = 'Help me plan a birthday party.';
  await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  assert.equal(f.$('api-result').hidden, false); assert.deepEqual(f.rewritten, []);
  const apply = f.$('api-result-card').querySelector('button'); assert.equal(apply.textContent, 'Put this in the preview');
  await apply.dispatch('click'); assert.deepEqual(f.rewritten, [rewrite]);
  assert.equal(f.state.input.prompt, 'Help me plan a birthday party.'); assert.equal(f.$('api-dialog').open, false);
  await f.$('api-dialog').flush(); assert.equal(f.document.activeElement, f.$('revised-prompt'));
});

test('permission refusal leaves basic work intact and never opens credential or provider requests', async () => {
  const f = fixture({ permission: false }); await f.ui.open(); await f.$('api-connect').dispatch('click');
  assert.equal(f.calls.some(call => call.action === 'configure'), false); assert.equal(f.reviewCalls().length, 0);
  assert.match(f.$('api-status').textContent, /not allowed|Basic review/i); assert.equal(f.state.input.prompt, 'Help me plan a birthday party.');
});

test('malformed output and raw provider failures are not applied or exposed as diagnostic text', async () => {
  for (const review of [
    async () => ({ text: '{unfinished', provider: 'openai', model: FIRST.model, usage: usage(1) }),
    async () => { throw new Error('fictional-sensitive-token-in-provider-error'); },
  ]) {
    const f = fixture({ review }); await f.check(); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
    assert.equal(f.$('api-result').hidden, true); assert.deepEqual(f.kept, []); assert.deepEqual(f.rewritten, []);
    assert.equal(f.$('api-status').textContent.includes('fictional-sensitive-token'), false);
    assert.match(f.$('api-status').textContent, /unchanged|could not|unexpected|incomplete|not available/i);
    assert.equal(f.reviewCalls().length, 1);
  }
});

test('successful requests update the visible local usage count', async () => {
  const f = fixture(); await f.check(); assert.match(f.$('api-usage').textContent, /0 of 20/);
  await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  assert.match(f.$('api-usage').textContent, /1 of 20/);
});

test('an older queued close event does not cancel a newly reopened companion action', async () => {
  const gate = deferred(); const f = fixture({ statusGate: gate }); await f.ui.open({ currentTarget: f.$('api-open') });
  await f.$('api-close').dispatch('click'); await f.ui.open({ currentTarget: f.$('api-open') });
  const check = f.$('api-check').dispatch('click'); await tick();
  await f.$('api-dialog').flush();
  const current = f.calls.find(call => call.action === 'status'); assert.ok(current); assert.equal(current.options.signal.aborted, false);
  assert.equal(f.$('api-dialog').open, true); assert.notEqual(f.document.activeElement, f.$('api-open'));
  gate.resolve(); await check;
});

test('Done stops the previous request before its queued close event and ignores its late reply', async () => {
  const oldRequest = deferred(), newSetup = deferred();
  const f = fixture({ review: () => oldRequest.promise, configure: () => newSetup.promise });
  await f.check(); await f.$('api-preview').dispatch('click');
  const send = f.$('api-send').dispatch('click'); await tick();
  assert.equal(f.document.activeElement, f.$('api-stop'));
  await f.$('api-close').dispatch('click');
  assert.equal(f.reviewCalls()[0].options.signal.aborted, true);
  assert.equal(f.$('api-shared-input').value, '');
  await f.ui.open({ currentTarget: f.$('api-open') });
  const setup = f.$('api-connect').dispatch('click'); await tick();
  await f.$('api-dialog').flush();
  oldRequest.resolve({ text: response({}), provider: 'openai', model: FIRST.model, usage: usage(1) }); await send;
  assert.equal(f.$('api-result').hidden, true);
  assert.equal(f.$('api-stop').hidden, false);
  assert.match(f.$('api-status').textContent, /Opening the companion/);
  newSetup.resolve({ connections: [FIRST, SECOND], usage: usage(1) }); await setup;
  assert.match(f.$('api-status').textContent, /Connection settings saved/);
});

test('Escape cancels pending setup permission before native work and returns focus', async () => {
  const gate = deferred(), f = fixture({ permission: () => gate.promise });
  await f.ui.open({ currentTarget: f.$('api-open') });
  const setup = f.$('api-connect').dispatch('click'); await tick();
  const event = await f.$('api-dialog').dispatch('cancel');
  assert.equal(event.defaultPrevented, true);
  assert.equal(f.$('api-dialog').open, false);
  await f.$('api-dialog').flush();
  assert.equal(f.document.activeElement, f.$('api-open'));
  gate.resolve(true); await setup;
  assert.deepEqual(f.calls.map(call => call.action), ['access']);
  assert.match(f.$('api-status').textContent, /Stopped waiting for the companion/);
});

test('a stopped remove cannot change the reopened dialog or its settings', async () => {
  const gate = deferred(), f = fixture({ remove: () => gate.promise }); await f.check();
  const remove = f.$('api-remove').dispatch('click'); await tick();
  await f.$('api-stop').dispatch('click');
  assert.equal(f.calls.find(call => call.action === 'remove').options.signal.aborted, true);
  assert.match(f.$('api-status').textContent, /Check connection setup/);
  assert.equal(f.document.activeElement, f.$('api-preview'));
  await f.$('api-close').dispatch('click'); await f.ui.open({ currentTarget: f.$('api-open') });
  await f.$('api-dialog').flush();
  await f.$('api-preview').dispatch('click');
  gate.resolve({ connections: [SECOND], usage: usage(0) }); await remove;
  assert.match(f.$('api-share-destination').textContent, /My OpenAI/);
  assert.match(f.$('api-status').textContent, /Review what will be shared/);
  assert.equal(f.writes.length, 1);
});

test('a completed check cannot publish success or focus after closing during storage', async () => {
  const gate = deferred(), f = fixture({ storageSet: () => gate.promise });
  const check = f.check(); await tick();
  assert.equal(f.writes.length, 1);
  await f.$('api-close').dispatch('click');
  await f.ui.open({ currentTarget: f.$('api-open') });
  await f.$('api-dialog').flush();
  await f.$('api-preview').dispatch('click');
  gate.resolve(); await check;
  assert.equal(f.document.activeElement, f.$('api-share-title'));
  assert.match(f.$('api-status').textContent, /Review what will be shared/);
});

test('native setup cancellation and check success use action-specific messages', async () => {
  const f = fixture({ configure: () => { throw Object.assign(new Error('private diagnostic'), { code: 'cancelled' }); } });
  await f.check();
  assert.match(f.$('api-status').textContent, /Saved connections found/);
  await f.$('api-connect').dispatch('click');
  assert.match(f.$('api-status').textContent, /Connection setup was cancelled/);
  assert.doesNotMatch(f.$('api-status').textContent, /private diagnostic|install/i);
  assert.equal(f.reviewCalls().length, 0);
});

test('keyboard focus follows result cards, choices, and the next draft action', async () => {
  const f = fixture({ keepFocusId: 'generate-revision', reply: { questions: [{ question: 'How many guests?', why: 'Plan supplies.' }] } });
  await f.check(); await f.$('api-preview').dispatch('click');
  await f.$('api-share-back').dispatch('click');
  assert.equal(f.document.activeElement, f.$('api-preview'));
  await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  assert.match(f.document.activeElement.textContent, /How the AI understood/);
  await f.$('api-next').dispatch('click');
  assert.equal(f.document.activeElement.textContent, 'How many guests?');
  const answer = f.$('api-result-card').querySelector('textarea'); answer.value = 'Six.'; await answer.dispatch('input');
  await f.$('api-next').dispatch('click');
  assert.equal(f.$('api-next').disabled, true);
  assert.equal(f.document.activeElement.textContent, 'Keep in mind');
  await f.$('api-keep').dispatch('click'); await f.$('api-dialog').flush();
  assert.equal(f.document.activeElement, f.$('generate-revision'));
});

test('refused wording does not close the dialog or claim it was applied', async () => {
  const f = fixture({ rejectRewrite: true, reply: { interpretation: '', revisedPrompt: 'Please help me plan a birthday party.' } });
  await f.check(); await f.stage('rewrite');
  f.state.rewriteAllowed = true; f.state.input.preview = 'Help me plan a birthday party.';
  await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
  await f.$('api-result-card').querySelector('button').dispatch('click');
  assert.equal(f.$('api-dialog').open, true);
  assert.equal(f.document.activeElement, f.$('api-preview'));
  assert.deepEqual(f.rewritten, []);
  assert.match(f.$('api-status').textContent, /preview needs attention/);
});

test('keeping the matching API task answer resolves help without repeating it in another editor', async () => {
  const input = { prompt: 'help', context: ['Biology class.'], goal: '', answers: [], suggestions: [] };
  const analysis = analyzePrompt(input);
  const task = analysis.findings.find(finding => finding.id === 'task-clarity').clarification;
  assert.equal(analysis.readiness.status, 'clarify');
  const f = fixture({ reply: { interpretation: '', questions: [{ question: task.prompt, why: 'The intended task is missing.' }] } });
  f.state.input = input; f.state.findings = analysis.findings;
  await f.check(); await f.stage('interpret'); await f.$('api-preview').dispatch('click');
  assert.equal(f.reviewCalls().length, 0);
  await f.$('api-send').dispatch('click');
  const field = f.$('api-result-card').querySelector('textarea');
  field.value = 'Explain photosynthesis.'; await field.dispatch('input');
  assert.equal(f.kept.length, 0, 'Typing alone does not keep the answer');
  await f.$('api-keep').dispatch('click');
  assert.deepEqual(f.kept[0].answers, [{ questionId: 'task', question: task.prompt,
    answer: 'Explain photosynthesis.', answerRole: 'task' }]);
  const session = new RevisionSession();
  for (const answer of f.kept[0].answers) session.setAnswer(answer.questionId, answer.question, answer.answer, answer.answerRole);
  const updated = { ...input, answers: session.getAnswers() };
  assert.notEqual(analyzePrompt(updated).readiness.status, 'clarify');
  assert.equal(analyzePrompt(updated).findings.some(finding => finding.id === 'task-clarity'), false);
  const candidate = session.generate(input);
  assert.equal(session.canUse(input), true);
  assert.equal(candidate.text.split('Explain photosynthesis.').length - 1, 1);
  assert.equal(candidate.text.split('Biology class.').length - 1, 1);
  assert.equal(f.state.input.prompt, 'help');
  assert.equal(f.reviewCalls().length, 1, 'Keep and Build do not send another request');
  assert.equal(JSON.stringify(f.writes).includes('photosynthesis'), false);
});

test('unrelated or expanded API questions cannot supply task intent from their answers', async () => {
  const input = { prompt: 'help', context: [], goal: '', answers: [], suggestions: [] };
  const analysis = analyzePrompt(input);
  const task = analysis.findings.find(finding => finding.id === 'task-clarity').clarification;
  for (const question of ['Who should read the answer?', `${task.prompt} Also, who will read the result?`]) {
    const f = fixture({ reply: { interpretation: '', questions: [{ question, why: '' }] } });
    f.state.input = input; f.state.findings = analysis.findings;
    await f.check(); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
    const field = f.$('api-result-card').querySelector('textarea');
    field.value = 'Explain photosynthesis.'; await field.dispatch('input');
    await f.$('api-keep').dispatch('click');
    const kept = f.kept[0].answers[0];
    assert.match(kept.questionId, /^api-/); assert.equal(kept.answerRole, undefined);
    const updated = { ...input, answers: [kept] };
    assert.equal(analyzePrompt(updated).readiness.status, 'clarify');
    const session = new RevisionSession(); session.generate(updated);
    assert.equal(session.canUse(updated), false);
    assert.equal(f.reviewCalls().length, 1);
  }
});

test('a matching question is linked only while the local task question is required, including suggestion cards', async () => {
  const input = { prompt: 'help', context: [], goal: '', answers: [], suggestions: [] };
  const findings = analyzePrompt(input).findings;
  const task = findings.find(finding => finding.id === 'task-clarity').clarification;
  for (const required of [true, false]) {
    const f = fixture({ reply: { interpretation: '', suggestions: [{ title: 'Clarify the task', detail: 'State what help should do.',
      instruction: '', question: task.prompt.toUpperCase().replace(/ /g, '  ') }] } });
    f.state.input = input;
    f.state.findings = required ? findings : [];
    await f.check(); await f.stage('suggest'); await f.$('api-preview').dispatch('click'); await f.$('api-send').dispatch('click');
    const field = f.$('api-result-card').querySelector('textarea');
    field.value = 'Explain photosynthesis.'; await field.dispatch('input'); await f.$('api-keep').dispatch('click');
    const kept = f.kept[0].answers[0];
    assert.equal(kept.questionId === 'task', required);
    assert.equal(kept.answerRole, required ? 'task' : undefined);
    assert.equal(f.reviewCalls().length, 1);
  }
});

test('a personal Hicap default can use all three explicit model choices without adding another key or connection', async () => {
  const models = { interpret: 'family/interpret-fixture', suggest: 'family/suggest-fixture', rewrite: 'family/rewrite-fixture' };
  const saved = { defaultConnectionId: SECOND.id, overrides: Object.fromEntries(Object.entries(models).map(([stage, model]) =>
    [stage, { connectionId: '', model }])) };
  const f = fixture({ saved, connections: [SECOND] }); f.state.rewriteAllowed = true;
  await f.check();
  for (const [stage, model] of Object.entries(models)) {
    await f.stage(stage); await f.$('api-preview').dispatch('click');
    assert.match(f.$('api-share-destination').textContent, /Hicap/);
    await f.$('api-send').dispatch('click');
    const call = f.reviewCalls().at(-1);
    assert.equal(call.fields.connectionId, SECOND.id); assert.equal(call.fields.model, model);
    assert.equal(call.fields.stage, stage); assert.equal('apiKey' in call.fields, false);
  }
  assert.equal(f.reviewCalls().length, 3);
  assert.equal(f.calls.some(item => item.action === 'configure'), false, 'Stage choices do not create more key entries');
  const stored = f.writes.at(-1)[SETTINGS_KEY];
  assert.deepEqual(stored, saved); assert.equal(Object.hasOwn(stored, 'provider'), false);
});

test('a fresh shared user has no personal Hicap defaults, stage choices or automatic connection', async () => {
  const personal = fixture({ saved: { defaultConnectionId: SECOND.id, overrides: { suggest: { model: 'family/personal-model', connectionId: SECOND.id } } }, connections: [SECOND] });
  await personal.check(); assert.equal(personal.$('api-connection').value, SECOND.id);
  const fresh = fixture({ connections: [] }); await fresh.check();
  assert.equal(fresh.$('api-connection-field').hidden, true); assert.equal(fresh.$('api-preview').disabled, true);
  assert.match(fresh.$('api-destination').textContent, /No service connected/);
  const stored = fresh.writes.at(-1)[SETTINGS_KEY];
  assert.equal(stored.defaultConnectionId, '');
  assert.ok(Object.values(stored.overrides).every(value => value.connectionId === '' && value.model === ''));
  assert.equal(JSON.stringify(stored).includes('personal-model'), false); assert.equal(JSON.stringify(stored).includes(SECOND.id), false);
  assert.equal(fresh.reviewCalls().length, 0); assert.equal(fresh.calls.some(item => item.action === 'configure'), false);
});

test('Google Gemini is clearly named and uses its own connection and exact model without rewriting the draft', async () => {
  const gemini = { id: '33333333-3333-3333-3333-333333333333', provider: 'gemini', label: 'My Google connection', model: 'models/gemini-fixture' };
  const f = fixture({ connections: [gemini] }); const before = structuredClone(f.state.input);
  await f.check(); assert.match(f.$('api-connection').textContent, /Google Gemini/);
  assert.match(f.$('api-destination').textContent, /Google Gemini/);
  await f.$('api-preview').dispatch('click'); assert.match(f.$('api-share-destination').textContent, /Google Gemini/);
  await f.$('api-send').dispatch('click');
  assert.equal(f.reviewCalls()[0].fields.connectionId, gemini.id);
  assert.equal(f.reviewCalls()[0].fields.model, gemini.model); assert.deepEqual(f.state.input, before);
  assert.equal(f.$('api-result').hidden, false); assert.equal(f.kept.length, 0); assert.equal(f.rewritten.length, 0);
});
