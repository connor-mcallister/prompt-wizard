import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { RevisionSession } from '../extension/core/revision-session.js';
import { explainPreviewState } from '../extension/core/preview-state.js';
import { planSuggestion } from '../extension/core/classifier.js';

const source = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');

// Run the actual controller functions and event handlers. The model and DOM are
// controlled boundaries; preview validity and input freshness use the real session.
function functionSource(name) {
  const match = source.match(new RegExp(`^(?:async )?function ${name}\\([^\\n]*}\\r?$`, 'm'))
    ?? source.match(new RegExp(`^(?:async )?function ${name}\\([^]*?^}`, 'm'));
  assert.ok(match, `Missing controller function: ${name}`);
  return match[0];
}
function listenerSource(id, event) {
  const start = source.indexOf(`$('${id}').addEventListener('${event}',`);
  assert.notEqual(start, -1, `Missing ${event} listener: ${id}`);
  const rest = source.slice(start);
  const line = rest.split('\n')[0];
  if (line.trimEnd().endsWith('});')) return line;
  const match = rest.match(/^[^]*?^\}\);/m);
  assert.ok(match, `Unterminated listener: ${id}`);
  return match[0];
}
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function fixture({ classify, loadWriter, rewrite } = {}) {
  const fields = new Map(), statuses = [], copied = [], setupCalls = [];
  let loadCalls = 0, rewriteCalls = 0, reviews = 0, context;
  const field = id => {
    if (!fields.has(id)) {
      const handlers = new Map();
      fields.set(id, {
        value: '', textContent: '', hidden: true, disabled: false, checked: false, focused: false, selected: false,
        addEventListener(event, handler) { const list = handlers.get(event) ?? []; list.push(handler); handlers.set(event, list); },
        async fire(event) { for (const handler of handlers.get(event) ?? []) await handler(new Event(event)); },
        dispatchEvent(event) { for (const handler of handlers.get(event.type) ?? []) handler(event); },
        replaceChildren() {}, append() {}, focus() { this.focused = true; }, select() { this.selected = true; },
      });
    }
    return fields.get(id);
  };
  field('prompt').value = 'Explain photosynthesis to a beginner.';
  field('use-local-model').checked = true;
  const session = new RevisionSession();
  const compositionInput = () => ({ prompt: field('prompt').value, context: field('added-context').value,
    task: context?.taskCorrection ? { ...context.taskCorrection } : null });
  session.generate(compositionInput());
  field('revised-prompt').value = session.candidate.text;
  const scope = {
    apiAssistance: null, browserHandoff: null,
    localModelSetup: { open: (opener, featureId) => setupCalls.push({ opener, featureId }) },
    $: field, document: { querySelectorAll: () => [], createElement: () => ({ textContent: '' }) },
    navigator: { clipboard: { writeText: async text => { copied.push(text); } } },
    Event, AbortController,
    snapshot: {}, history: [], result: { interpretation: { taskId: 'general', label: 'General request' } },
    revision: 0, generation: 1, taskCorrection: null, taskClassifier: null, suggestedTask: null, taskModelSource: null,
    rewriteController: null, rewriteSource: '', MAX_REWRITE_INPUT_CHARS: 2400,
    analysisRecord: null, previewConflictKey: '', promptBuilderState: {},
    revisionSession: session, compositionInput,
    analysisSignature: () => JSON.stringify({ ...compositionInput(), answers: session.getAnswers() }),
    taskLabels: { debugging: 'Debug code' }, planSuggestion,
    loadLocalEmbedder: async () => ({ ok: true, embed() {} }),
    createTaskClassifier: () => ({ classify: classify ?? (async () => ({ status: 'suggestion', taskId: 'debugging' })) }),
    loadLocalGenerator: async () => { loadCalls++; return loadWriter ? loadWriter() : { ok: true, generate() {} }; },
    requestRewrite: async options => { rewriteCalls++; return rewrite ? rewrite(options) : { status: 'proposal', text: 'Explain how photosynthesis works, using beginner-friendly language.', warnings: [] }; },
    runReview() { reviews++; }, status: message => statuses.push(message), updatePresetState() {},
    describeNextAdditions: () => ({ text: '' }), describeBuiltAdditions: () => '', explainPreviewState,
    refreshComparisonState() {}, refreshJourney() {}, refreshTechnicalData() {},
    node: () => ({}), renderSection: () => ({}), explainRevision: () => ({}),
    rememberWizardChange() { scope.history.push(session.capture()); },
    goTo(section, id) { field(id).focus(); },
  };
  context = vm.createContext(scope);
  const functions = ['classifierStatus', 'hideTaskSuggestion', 'taskModelIsCurrent', 'refreshModelProposals', 'suggestTaskWithModel',
    'rewriteStatus', 'rewriteIsCurrent', 'clearRewrite', 'updateRevisionState', 'stale', 'promptEdited'];
  const listeners = [['use-suggested-task', 'click'], ['use-local-model', 'change'], ['suggest-rewording', 'click'],
    ['rewrite-open-setup', 'click'],
    ['use-rewrite', 'click'], ['copy-rewrite', 'click'], ['copy-revision', 'click'], ['revised-prompt', 'input']];
  vm.runInContext([...functions.map(functionSource), ...listeners.map(([id, event]) => listenerSource(id, event))].join('\n'), context);
  return { context, field, session, statuses, copied, setupCalls, counts: () => ({ loadCalls, rewriteCalls, reviews }),
    suggestTask: () => context.suggestTaskWithModel(context.generation, field('prompt').value, context.result.interpretation),
    rewrite: () => field('suggest-rewording').fire('click'),
    editPreview(text) { field('revised-prompt').value = text; field('revised-prompt').dispatchEvent(new Event('input')); },
  };
}

test('editing the draft removes an already displayed model task and prevents applying it', async () => {
  const f = fixture();
  await f.suggestTask();
  assert.equal(f.field('task-suggestion').hidden, false);
  f.field('prompt').value = 'Write an invitation to a school event.';
  f.context.promptEdited();
  assert.equal(f.field('task-suggestion').hidden, true);
  await f.field('use-suggested-task').fire('click');
  assert.equal(f.context.taskCorrection, null);
  assert.equal(f.counts().reviews, 0);
});

test('accepting a task checks the current snapshot even if an input event was missed', async () => {
  const f = fixture();
  await f.suggestTask();
  f.field('prompt').value = 'Write an invitation to a school event.';
  await f.field('use-suggested-task').fire('click');
  assert.equal(f.context.taskCorrection, null);
  assert.equal(f.counts().reviews, 0);
  assert.match(f.statuses.at(-1), /changed.*Review again/);
});

test('changed added context invalidates displayed and pending task suggestions without a new generation', async () => {
  const shown = fixture();
  await shown.suggestTask();
  const originalGeneration = shown.context.generation;
  shown.field('added-context').value = 'The actual request is to plan a lesson.';
  shown.context.updateRevisionState();
  assert.equal(shown.context.generation, originalGeneration);
  assert.equal(shown.field('task-suggestion').hidden, true);
  await shown.field('use-suggested-task').fire('click');
  assert.equal(shown.counts().reviews, 0);

  const gate = deferred(), started = deferred();
  const pending = fixture({ classify: () => { started.resolve(); return gate.promise; } });
  const work = pending.suggestTask();
  await started.promise;
  pending.field('added-context').value = 'A new goal while the model is running.';
  pending.context.updateRevisionState();
  gate.resolve({ status: 'suggestion', taskId: 'debugging' });
  await work;
  assert.equal(pending.field('task-suggestion').hidden, true);
  assert.equal(pending.field('classifier-status').textContent, '');
});

test('turning the model off cancels a pending suggestion until another deliberate Review', async () => {
  const gate = deferred(), started = deferred();
  const f = fixture({ classify: () => { started.resolve(); return gate.promise; } });
  const work = f.suggestTask();
  await started.promise;
  f.field('use-local-model').checked = false;
  await f.field('use-local-model').fire('change');
  f.field('use-local-model').checked = true;
  await f.field('use-local-model').fire('change');
  gate.resolve({ status: 'suggestion', taskId: 'debugging' });
  await work;
  assert.equal(f.field('task-suggestion').hidden, true);
  assert.equal(f.counts().reviews, 0);
});

test('an unchanged model task remains explicitly acceptable', async () => {
  const f = fixture();
  await f.suggestTask();
  await f.field('use-suggested-task').fire('click');
  assert.equal(f.context.taskCorrection.id, 'debugging');
  assert.equal(f.counts().reviews, 1);
  assert.equal(f.field('task-suggestion').hidden, true);
});

test('editing a preview clears its model proposal while preserving the manual edit', async () => {
  const f = fixture();
  await f.rewrite();
  assert.equal(f.field('rewrite-result').hidden, false);
  f.editPreview('Explain photosynthesis in a short paragraph for a beginner.');
  assert.equal(f.field('rewrite-result').hidden, true);
  assert.equal(f.field('rewrite-proposal').value, '');
  await f.field('copy-rewrite').fire('click');
  assert.deepEqual(f.copied, []);
  assert.equal(f.session.candidate.text, 'Explain photosynthesis in a short paragraph for a beginner.');
});

test('Copy and Apply both reject a rewrite after source details change, even without an input event', async () => {
  for (const button of ['copy-rewrite', 'use-rewrite']) {
    const f = fixture();
    await f.rewrite();
    const preview = f.field('revised-prompt').value;
    f.field('added-context').value = 'Use an example from gardening.';
    await f.field(button).fire('click');
    assert.deepEqual(f.copied, []);
    assert.equal(f.field('revised-prompt').value, preview);
    assert.match(f.field('rewrite-status').textContent, /changed.*not (?:copied|applied)/);
  }
});

test('an in-flight rewrite cannot restore a proposal after a manual preview edit', async () => {
  const gate = deferred(), started = deferred();
  const f = fixture({ rewrite: () => { started.resolve(); return gate.promise; } });
  const work = f.rewrite();
  await started.promise;
  assert.equal(f.counts().rewriteCalls, 1);
  f.editPreview('Explain photosynthesis with an example I can try myself.');
  gate.resolve({ status: 'proposal', text: 'An old model response.', warnings: [] });
  await work;
  assert.equal(f.field('rewrite-result').hidden, true);
  assert.equal(f.field('rewrite-proposal').value, '');
  assert.equal(f.field('revised-prompt').value, 'Explain photosynthesis with an example I can try myself.');
});

test('changing the preview during model loading prevents generation', async () => {
  const gate = deferred(), f = fixture({ loadWriter: () => gate.promise });
  const work = f.rewrite();
  f.editPreview('Explain photosynthesis using a diagram description.');
  gate.resolve({ ok: true, generate() {} });
  await work;
  assert.equal(f.counts().rewriteCalls, 0);
  assert.equal(f.field('rewrite-result').hidden, true);
});

test('a current rewrite can be copied or applied without replacing the original draft', async () => {
  const f = fixture();
  const original = f.field('prompt').value;
  const edited = 'Explain photosynthesis using my example.\n\nPreserve this exact wording.';
  f.editPreview(edited);
  await f.rewrite();
  const proposal = f.field('rewrite-proposal').value;
  await f.field('copy-rewrite').fire('click');
  assert.deepEqual(f.copied, [proposal]);
  assert.equal(f.field('prompt').value, original);
  await f.field('use-rewrite').fire('click');
  assert.equal(f.field('revised-prompt').value, proposal);
  assert.equal(f.session.candidate.text, proposal);
  assert.equal(f.field('prompt').value, original);
  assert.equal(f.context.history.at(-1).candidate.text, edited);
  assert.equal(f.field('revised-prompt').focused, true);
});

test('clipboard failure only offers manual copy for the still-current exact text', async () => {
  for (const [button, id] of [['copy-revision', 'revised-prompt'], ['copy-rewrite', 'rewrite-proposal']]) {
    const f = fixture();
    f.editPreview('Explain photosynthesis.\n\n  Use my exact spacing.  ');
    await f.rewrite();
    const field = f.field(id), clipboard = f.context.navigator.clipboard, gate = deferred();
    const expected = field.value;
    clipboard.writeText = async text => { f.copied.push(text); await gate.promise; throw new Error('fixture clipboard failure'); };
    const copy = f.field(button).fire('click');
    f.editPreview('Explain photosynthesis with a newer example.');
    const updatedStatus = f.field('rewrite-status').textContent;
    gate.resolve(); await copy;
    assert.deepEqual(f.copied, [expected]);
    assert.equal(field.focused, false); assert.equal(field.selected, false);
    assert.deepEqual(f.statuses, []); assert.equal(f.field('rewrite-status').textContent, updatedStatus);

    await f.rewrite();
    await f.field(button).fire('click');
    assert.equal(field.focused, true); assert.equal(field.selected, true);
    assert.match(button === 'copy-revision' ? f.statuses.at(-1) : f.field('rewrite-status').textContent, /selected for manual copy/);
  }
});

test('an oversized preview is rejected before loading the writing model', async () => {
  const f = fixture();
  const long = 'Explain photosynthesis clearly. '.repeat(90);
  f.editPreview(long);
  await f.rewrite();
  assert.equal(f.counts().loadCalls, 0);
  assert.equal(f.counts().rewriteCalls, 0);
  assert.equal(f.field('revised-prompt').value, long);
  assert.match(f.field('rewrite-status').textContent, /2,?400 characters.*Shorten/);
});

test('a missing writer offers setup directly below its status without changing or sending the prompt', async () => {
  const f = fixture({ loadWriter: async () => ({ ok: false, code: 'WRITER_NOT_INSTALLED', message: 'The local writing model is not installed yet.' }) });
  const draft = f.field('prompt').value, preview = f.field('revised-prompt').value;
  await f.rewrite();
  assert.equal(f.field('rewrite-setup').hidden, false);
  assert.match(f.field('rewrite-status').textContent, /not installed yet/);
  assert.equal(f.counts().rewriteCalls, 0); assert.deepEqual(f.setupCalls, []);
  await f.field('rewrite-open-setup').fire('click');
  assert.equal(f.setupCalls.length, 1);
  assert.equal(f.setupCalls[0].featureId, 'writing'); assert.equal(f.setupCalls[0].opener, f.field('rewrite-open-setup'));
  assert.equal(f.field('prompt').value, draft); assert.equal(f.field('revised-prompt').value, preview);
  assert.equal(f.session.candidate.text, preview);
});

test('missing-model setup becomes stale after manual edits and cannot reopen from old feedback', async () => {
  const f = fixture({ loadWriter: async () => ({ ok: false, code: 'WRITER_NOT_INSTALLED', message: 'Not installed.' }) });
  await f.rewrite(); assert.equal(f.field('rewrite-setup').hidden, false);
  f.editPreview('Explain photosynthesis with a gardening example.');
  assert.equal(f.field('rewrite-setup').hidden, true);
  await f.field('rewrite-open-setup').fire('click');
  assert.deepEqual(f.setupCalls, []);
  assert.equal(f.field('revised-prompt').value, 'Explain photosynthesis with a gardening example.');
});

test('late missing-writer results and installed-model load failures do not offer an inappropriate download', async () => {
  const gate = deferred(), late = fixture({ loadWriter: () => gate.promise });
  const work = late.rewrite();
  late.editPreview('Explain photosynthesis as a simple sequence.');
  gate.resolve({ ok: false, code: 'WRITER_NOT_INSTALLED', message: 'Not installed.' });
  await work; assert.equal(late.field('rewrite-setup').hidden, true);
  const failure = fixture({ loadWriter: async () => ({ ok: false, code: 'WRITER_LOAD_FAILED', message: 'The model could not start.' }) });
  await failure.rewrite(); assert.equal(failure.field('rewrite-setup').hidden, true);
  assert.equal(failure.counts().rewriteCalls, 0);
});

test('actual browser-handoff wiring uses the edited preview and the same validity lifecycle as Use and Copy', () => {
  const f = fixture(), scope = f.context, refreshed = [];
  let options;
  scope.createBrowserHandoff = value => {
    options = value;
    return { sync() { refreshed.push(options.getPreview()); }, clear() {} };
  };
  const wiring = source.match(/^browserHandoff = createBrowserHandoff\(\{[^]*?^\}\);/m);
  assert.ok(wiring, 'Exercise the actual wizard handoff binding');
  vm.runInContext(wiring[0], scope);
  const before = structuredClone(scope.revisionSession.capture());
  assert.equal(options.getPreview().usable, true);
  assert.equal(options.getPreview().text, f.field('revised-prompt').value);
  assert.equal(options.getPreview().candidate, scope.revisionSession.candidate);
  assert.deepEqual(scope.revisionSession.capture(), before, 'Reading handoff state cannot consume the proposal');

  const edited = 'Explain photosynthesis using exactly one analogy.\n\nPreserve this final newline.\n';
  f.editPreview(edited);
  assert.equal(refreshed.at(-1).usable, true);
  assert.equal(refreshed.at(-1).text, edited);
  assert.equal(f.field('use-revision').disabled, false); assert.equal(f.field('copy-revision').disabled, false);
  assert.equal(scope.history.length, 0); assert.equal(f.field('prompt').value, 'Explain photosynthesis to a beginner.');

  f.field('revised-prompt').value = 'Unsynchronized text';
  assert.equal(options.getPreview().usable, false, 'A missed input event cannot hand off text absent from the candidate');
  f.field('revised-prompt').value = edited;
  f.field('added-context').value = 'A newly changed audience.';
  scope.updateRevisionState();
  assert.equal(refreshed.at(-1).usable, false);
  assert.equal(f.field('use-revision').disabled, true); assert.equal(f.field('copy-revision').disabled, true);

  f.field('added-context').value = '';
  f.editPreview('Give hints only because I need my own solution. Also provide the corrected code and explain how to fix it.');
  assert.equal(options.getPreview().usable, false, 'Conflict validation also gates browser handoff');
  f.editPreview(''); assert.equal(options.getPreview().usable, false);
  scope.revisionSession.reset(); scope.updateRevisionState();
  assert.equal(refreshed.at(-1).candidate, null); assert.equal(refreshed.at(-1).usable, false);
  assert.equal(scope.history.length, 0, 'Handoff availability must not add Undo entries');
});
