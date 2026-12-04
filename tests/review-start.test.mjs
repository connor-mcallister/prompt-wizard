import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { review, promptHelp, interpretTask, DEFAULT_PREFERENCES } from '../extension/core/review.js';
import { analyzePrompt } from '../extension/core/analyze.js';
import { buildRefinementView } from '../extension/core/refinement-view.js';
import { guidedCardState } from '../extension/core/guidance.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { sanitizePromptBuilder, buildPromptDetails } from '../extension/core/prompt-builder.js';
import { PreviewRebuildGuard } from '../extension/core/preview-rebuild.js';
import { composePrompt } from '../extension/core/compose.js';
import { proposeConflictEdit } from '../extension/core/conflict-guidance.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const source = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
const example = 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.';

// Execute the actual controller functions with real analysis/card planning and
// stub only the DOM presentation boundary. No browser or native UI is executed.
function functionSource(name) {
  const found = source.match(new RegExp(`^(?:async )?function ${name}\\([^\\n]*}\\r?$`, 'm'))
    ?? source.match(new RegExp(`^(?:async )?function ${name}\\([^]*?^}`, 'm'));
  assert.ok(found, `Controller function ${name} is required by this workflow fixture`);
  return found[0];
}

function controller(prompt, previousPrompt = null, initialPointId = null) {
  const previous = previousPrompt ? review({ prompt: previousPrompt }, snapshot) : null;
  const fields = new Map();
  const field = id => {
    if (!fields.has(id)) fields.set(id, { id, value: '', textContent: '', hidden: false, disabled: false, open: true, isConnected: true,
      selectionStart: 0, selectionEnd: 0, selectionDirection: 'none', replaceChildren() {},
      close() { this.open = false; }, focus() { context.document.activeElement = this; },
      addEventListener(type, listener) { this[type] = listener; },
      setSelectionRange(start, end, direction) { this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction; },
    });
    return fields.get(id);
  };
  field('prompt').value = prompt;
  field('help-level').value = 'unspecified';
  field('problem-dialog').open = false;
  const checkedSuggestions = [];
  const statuses = [];
  const confirmations = [];
  let decision = Promise.resolve(null);
  let context;
  const scope = {
    apiAssistance: null, apiSelectedInstructions: [],
    previewRebuildGuard: null, PreviewRebuildGuard, composePrompt, proposeConflictEdit, activeProblem: null, returnProblemFocus: true, history: [],
    snapshot, review, promptHelp, interpretTask, analyzePrompt, buildRefinementView, guidedCardState, sanitizePromptBuilder, buildPromptDetails,
    clone: value => structuredClone(value), $: field,
    result: previous,
    analysisRecord: previous ? { analysis: previous.analysis } : null,
    activeQuestions: previous?.questions ?? [], refinementCards: [], skippedQuestionIds: [],
    currentPointId: initialPointId, generation: 0, revision: 0, selectedId: 'balanced',
    taskCorrection: null, capturedContext: null, reviewedAnalysisInput: null, reviewedComparison: null,
    promptBuilderState: sanitizePromptBuilder(), activeSuggestions: [],
    document: { querySelectorAll: () => checkedSuggestions },
    revisionSession: new RevisionSession(),
    tools: { close() {} },
    selected: () => ({ name: 'Balanced review', version: 1, settings: DEFAULT_PREFERENCES }),
    effective: () => structuredClone(DEFAULT_PREFERENCES), isDirty: () => false,
    analysisInput: () => ({ ...context.compositionInput(), answers: context.revisionSession.getAnswers() }),
    comparisonInputs: () => ({ prompt: field('prompt').value }),
    comparisonSignature: value => JSON.stringify(value),
    requestAnimationFrame: callback => callback(),
    rememberOriginal() {}, renderSuggestions() {}, fillTaskControls() {}, renderHelpOptions() {},
    renderRanking() {}, renderEvidence() {}, setVisible() {}, refreshComparisonState() {},
    updateRevisionState() {}, refreshTechnicalData() {}, showCandidate() {},
    rememberWizardChange: state => context.history.push(structuredClone(state)),
    captureWorkspace: () => ({ prompt: field('prompt').value, helpLevel: field('help-level').value, promptBuilder: structuredClone(context.promptBuilderState), revision: context.revisionSession.capture(), currentPointId: context.currentPointId }),
    askDialog: options => { confirmations.push(options); return decision; },
    clearRewrite() {}, hideTaskSuggestion() {}, suggestTaskWithModel() {}, classifierStatus() {}, // optional local-model boundary, off in these workflow checks
    status: message => statuses.push(message), goTo() {},
    showPoint(id) {
      const state = guidedCardState(context.refinementCards, id);
      context.currentPointId = state.currentId;
      return state;
    },
    renderRefinementFlow() {
      const plan = buildRefinementView({ analysis: context.analysisRecord?.analysis ?? {}, questions: context.activeQuestions,
        answers: context.revisionSession.getAnswers(), skippedQuestionIds: context.skippedQuestionIds });
      context.refinementCards = plan.cards;
      context.showPoint(context.currentPointId);
    },
    renderAnalysis(analysis) {
      context.analysisRecord = { analysis };
      context.renderRefinementFlow();
    },
  };
  context = vm.createContext(scope);
  vm.runInContext(['compositionInput', 'renderQuestions', 'renderAnswers', 'renderReview', 'runReview', 'requestPreviewRebuild', 'generateRevision', 'resolveProblem'].map(functionSource).join('\n'), context);
  return { context, field, checkedSuggestions, statuses, confirmations, decideWith: value => { decision = value; },
    settle: () => context.previewRebuildGuard?.whenSettled() ?? Promise.resolve(),
    assertNoControllerError() { assert.ok(!statuses.some(message => /could not finish|could not generate/i.test(message)), statuses.join('\n')); } };
}

test('a fresh example review starts at its highest-priority point after the full analysis is installed', async () => {
  const compatibleLength = example.replace('Keep the response under 100 words, but write at least 500 words.', 'Keep the response between 100 and 500 words.');
  for (const prompt of [example, compatibleLength]) for (const previousPrompt of [null, example, 'Research community gardens.']) {
      const fixture = controller(prompt, previousPrompt, 'question-debug-reproduction');
      await fixture.context.runReview();
      fixture.assertNoControllerError();
      const state = guidedCardState(fixture.context.refinementCards, fixture.context.currentPointId);
      assert.equal(state.currentId, 'question-help-boundary', `Previous request: ${previousPrompt}`);
      assert.equal(state.index, 0);
      assert.ok(state.count >= 4);
      assert.ok(!state.pointIds.includes('prompt-builder'), 'Optional shaping is outside the recommended point sequence');
    }
});

test('a fresh short or nonconflicting review cannot inherit a previously advanced example point', async () => {
  for (const prompt of ['Explain photosynthesis.', 'Draft an email to my manager about our deadline.']) {
    const fixture = controller(prompt, example, 'question-domain-context');
    await fixture.context.runReview();
    fixture.assertNoControllerError();
    const state = guidedCardState(fixture.context.refinementCards, fixture.context.currentPointId);
    assert.equal(state.index, state.count ? 0 : -1, prompt);
    assert.ok(!state.pointIds.includes('question-help-boundary'), prompt);
    assert.ok(!state.pointIds.includes('finding-length-conflict'), prompt);
  }
});

test('Build keeps an explicitly visited point when it remains in the current analysis', () => {
  const fixture = controller(example, example, 'question-debug-reproduction');
  const beforeInput = { prompt: example };
  fixture.context.generateRevision();
  fixture.assertNoControllerError();
  assert.equal(fixture.context.currentPointId, 'question-debug-reproduction');
  assert.equal(fixture.context.revisionSession.candidate?.record.sourcePrompt, beforeInput.prompt);
  assert.equal(fixture.context.revisionSession.candidate?.previewValidation?.requiresResolution
    ?? fixture.context.revisionSession.candidate?.record.validation.requiresResolution, true, 'Navigation must not clear a genuine help conflict');
});

function editedPreviewFixture(prompt = 'Explain photosynthesis.') {
  const fixture = controller(prompt);
  fixture.context.generateRevision(); fixture.context.history.length = 0;
  const text = `${fixture.context.revisionSession.candidate.text}\n\nKeep my hand-edited sentence.`;
  fixture.context.revisionSession.editCandidate(text); fixture.field('revised-prompt').value = text;
  return fixture;
}
function pendingDecision() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }

test('cancelling a rebuild keeps the exact edited preview, selection, answers and Undo history', async () => {
  const fixture = editedPreviewFixture(), scope = fixture.context, gate = pendingDecision();
  scope.revisionSession.setAnswer('context', 'Context?', 'A class exercise.');
  const field = fixture.field('revised-prompt'); field.setSelectionRange(5, 17, 'backward');
  const before = structuredClone(scope.captureWorkspace()); fixture.decideWith(gate.promise);
  scope.generateRevision(); scope.generateRevision();
  assert.equal(fixture.confirmations.length, 1, 'A second click must not create a second decision');
  assert.equal(fixture.confirmations[0].cancel, 'Keep editing');
  assert.equal(fixture.confirmations[0].confirm, 'Rebuild preview');
  assert.deepEqual(scope.captureWorkspace(), before);
  assert.equal(scope.history.length, 0);
  field.setSelectionRange(0, 0, 'none'); gate.resolve(null); await fixture.settle();
  assert.deepEqual(scope.captureWorkspace(), before);
  assert.equal(scope.history.length, 0);
  assert.deepEqual([field.selectionStart, field.selectionEnd, field.selectionDirection], [5, 17, 'backward']);
  assert.equal(scope.document.activeElement, field);
});

test('an explicitly approved rebuild reads the latest details and keeps the edited preview in Undo', async () => {
  const fixture = editedPreviewFixture(), scope = fixture.context, gate = pendingDecision();
  const priorText = scope.revisionSession.candidate.text;
  fixture.decideWith(gate.promise); scope.generateRevision();
  scope.promptBuilderState = sanitizePromptBuilder({ selected: ['context'], values: { context: 'Current context from the form.' } });
  scope.revisionSession.setAnswer('context', 'Extra context?', 'Current answer from the question.');
  gate.resolve({ name: '' }); await fixture.settle(); fixture.assertNoControllerError();
  const rebuilt = scope.revisionSession.candidate;
  assert.ok(rebuilt.text.includes('Current context from the form.'));
  assert.ok(rebuilt.text.includes('Current answer from the question.'));
  assert.ok(!rebuilt.text.includes('Keep my hand-edited sentence.'));
  assert.equal(scope.history.length, 1);
  assert.equal(scope.history[0].revision.candidate.text, priorText);
  scope.revisionSession.restore(scope.history[0].revision);
  assert.equal(scope.revisionSession.candidate.text, priorText, 'Existing Undo can restore the exact edited text');
});

test('an old rebuild approval cannot regenerate a cleared, replaced or newly edited workspace', async () => {
  for (const change of ['clear', 'replace', 'edit', 'undo']) {
    const fixture = editedPreviewFixture(), scope = fixture.context, gate = pendingDecision();
    fixture.decideWith(gate.promise); scope.generateRevision();
    if (change === 'clear') { scope.revisionSession.reset(); fixture.field('prompt').value = ''; }
    if (change === 'replace') { fixture.field('prompt').value = 'Explain a new independent topic.'; scope.revisionSession.generate(scope.compositionInput()); }
    if (change === 'edit') scope.revisionSession.editCandidate('A newer edit made while waiting.');
    if (change === 'undo') scope.revisionSession.restore(scope.revisionSession.capture());
    const before = scope.revisionSession.capture(); gate.resolve(true); await fixture.settle();
    assert.deepEqual(scope.revisionSession.capture(), before, change);
    assert.equal(scope.history.length, 0, change);
    assert.match(fixture.statuses.at(-1), /Nothing was rebuilt/);
  }
});

test('a deliberately emptied preview is protected before rebuilding from the nonempty source', async () => {
  const fixture = editedPreviewFixture(), scope = fixture.context, gate = pendingDecision();
  scope.revisionSession.editCandidate(''); fixture.field('revised-prompt').value = '';
  const before = scope.revisionSession.capture(); fixture.decideWith(gate.promise); scope.generateRevision();
  assert.equal(fixture.confirmations.length, 1);
  gate.resolve(null); await fixture.settle();
  assert.deepEqual(scope.revisionSession.capture(), before);
  assert.equal(fixture.field('revised-prompt').value, ''); assert.equal(scope.history.length, 0);
});

test('a draft conflict choice asks before replacing an edited preview and cancellation changes no help controls', async () => {
  const fixture = editedPreviewFixture(example), scope = fixture.context, gate = pendingDecision();
  scope.activeProblem = { source: 'draft', finding: analyzePrompt({ prompt: example }, snapshot).findings.find(item => item.id === 'help-boundary-conflict') };
  fixture.field('problem-dialog').open = true;
  const before = structuredClone(scope.captureWorkspace()); fixture.decideWith(gate.promise);
  scope.resolveProblem('hints_only');
  assert.equal(fixture.field('help-level').value, 'unspecified');
  assert.equal(fixture.field('problem-dialog').open, true);
  assert.equal(scope.history.length, 0);
  gate.resolve(null); await fixture.settle();
  assert.deepEqual(scope.captureWorkspace(), before);
  assert.equal(fixture.field('problem-dialog').open, true);
  assert.equal(scope.history.length, 0);
});

test('an approved draft conflict choice rebuilds once and Undo keeps both manual text and the old help choice', async () => {
  const fixture = editedPreviewFixture(example), scope = fixture.context, gate = pendingDecision();
  scope.activeProblem = { source: 'draft', finding: analyzePrompt({ prompt: example }, snapshot).findings.find(item => item.id === 'help-boundary-conflict') };
  fixture.field('problem-dialog').open = true;
  const before = structuredClone(scope.captureWorkspace()); fixture.decideWith(gate.promise);
  scope.resolveProblem('hints_only'); gate.resolve(true); await fixture.settle(); fixture.assertNoControllerError();
  assert.equal(fixture.confirmations.length, 1);
  assert.equal(fixture.field('help-level').value, 'hints_only');
  assert.equal(fixture.field('problem-dialog').open, false);
  assert.equal(scope.history.length, 1);
  assert.deepEqual(scope.history[0], before);
  assert.ok(!scope.revisionSession.candidate.text.includes('Also provide the corrected code'));
});

test('the actual composition input combines selected builder details and existing checked extras exactly once', () => {
  const fixture = controller('Explain photosynthesis.');
  fixture.context.promptBuilderState = sanitizePromptBuilder({
    selected: ['goal', 'context', 'audience', 'format'],
    values: { goal: 'Help me prepare for a classroom discussion.', context: 'We have covered plant cells.',
      audience: 'New biology students; use familiar words.', format: 'bullets', formatDetail: 'Exactly three points.',
      constraints: 'This stored but unselected detail must stay out.' },
  });
  fixture.context.activeSuggestions = [{ id: 'extra-example', purpose: 'Use a concrete example' }];
  fixture.checkedSuggestions.push({ dataset: { suggestion: 'extra-example' } });
  fixture.field('text-extra-example').value = 'Label any invented example clearly.';
  const input = fixture.context.compositionInput();
  assert.equal(input.goal, 'Help me prepare for a classroom discussion.');
  assert.equal(input.context, 'We have covered plant cells.');
  assert.deepEqual(Array.from(input.suggestions, item => item.id), ['extra-example', 'builder-audience', 'builder-format']);
  const output = fixture.context.revisionSession.generate(input).text;
  for (const supplied of [input.goal, input.context, 'New biology students; use familiar words.', 'Exactly three points.', fixture.field('text-extra-example').value]) {
    assert.equal(output.split(supplied).length - 1, 1, supplied);
  }
  assert.ok(!output.includes('This stored but unselected detail must stay out.'));
});

test('deselecting builder choices retains their editable values while removing them from the real composition input', () => {
  const fixture = controller('Explain photosynthesis.');
  fixture.context.promptBuilderState = sanitizePromptBuilder({ selected: [], values: {
    goal: 'A former goal that is now off.', context: 'A former context that is now off.',
    audience: 'A former audience that is now off.', format: 'table', formatDetail: 'A former format detail that is now off.',
  } });
  const input = fixture.context.compositionInput();
  assert.equal(input.goal, ''); assert.equal(input.context, ''); assert.equal(input.suggestions.length, 0);
  const output = fixture.context.revisionSession.generate(input).text;
  assert.doesNotMatch(output, /former|Organize the response in a table/);
  assert.equal(fixture.context.promptBuilderState.values.audience, 'A former audience that is now off.');
});

test('a material builder change makes the existing preview stale through the actual composition input', () => {
  const fixture = controller('Explain photosynthesis.');
  fixture.context.promptBuilderState = sanitizePromptBuilder({ selected: ['audience'], values: { audience: 'First-year biology students.' } });
  const session = fixture.context.revisionSession;
  session.generate(fixture.context.compositionInput());
  assert.equal(session.canUse(fixture.context.compositionInput()), true);
  fixture.context.promptBuilderState.values.audience = 'A primary-school class.';
  assert.equal(session.isStale(fixture.context.compositionInput()), true);
  assert.equal(session.canUse(fixture.context.compositionInput()), false);
  session.generate(fixture.context.compositionInput());
  assert.equal(session.canUse(fixture.context.compositionInput()), true);
  assert.match(session.candidate.text, /A primary-school class/);
  fixture.context.promptBuilderState.selected = [];
  assert.equal(session.isStale(fixture.context.compositionInput()), true);
});

test('kept API feedback flows through the actual wizard composer exactly once and Undo restores the earlier details', async () => {
  const prompt = 'Help me investigate this Java function for my school project. Give hints only; do not reveal the exact bug, a fix or corrected code.\n\n```java\nint total = items.length;\n```';
  const fixture = controller(prompt), scope = fixture.context;
  scope.history = []; scope.original = null; scope.guidanceLevel = 'beginner';
  // Run the real wiring callback rather than reconstructing its answer/addition handling.
  // Only its native client and UI factory are replaced; no browser or provider call occurs.
  scope.createNativeCompanion = () => ({});
  scope.createApiAssistance = value => ({ ...value, clear() {} });
  vm.runInContext(['captureWorkspace', 'restoreWorkspace', 'rememberWizardChange', 'rememberOriginal'].map(functionSource).join('\n'), scope);
  const wiring = source.match(/^apiAssistance = createApiAssistance\(\{[^]*?^\}\);/m);
  assert.ok(wiring, 'Actual optional API wiring must be present');
  vm.runInContext(wiring[0], scope);
  await scope.runReview(); fixture.assertNoControllerError();
  const answer = 'A single guiding question about how the total is calculated.', instruction = 'Pause after each hint.\nWait for my own attempt.';
  scope.apiAssistance.onKeepDetails({
    answers: [{ questionId: 'api-feedback-1', question: 'What should the first response contain?', answer }],
    suggestions: [{ id: 'api-suggestion-1', purpose: 'Keep the learner in control', text: instruction.replace('\n', '\r\n') }],
  });
  assert.equal(scope.history.length, 1, 'Keeping feedback records the actual earlier workspace for Undo');
  assert.equal(scope.revisionSession.getAnswers()[0].answer, answer);
  assert.equal(scope.compositionInput().suggestions.filter(item => item.id === 'api-suggestion-1').length, 1);
  for (let build = 0; build < 2; build++) {
    const candidate = scope.generateRevision(); fixture.assertNoControllerError();
    assert.ok(candidate, 'The real Build action must create a preview');
    assert.equal(candidate.text.split(answer).length - 1, 1);
    assert.equal(candidate.text.split(instruction).length - 1, 1);
    assert.match(candidate.text, /hints only|one small hint/i);
    assert.match(candidate.text, /int total = items\.length;/);
    assert.equal(scope.revisionSession.canUse(scope.compositionInput()), true);
    assert.equal(fixture.field('prompt').value, prompt, 'Building must leave the original draft unchanged');
  }
  // Undo each Build and then Keep details using the real workspace restore.
  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.candidate.text.split(instruction).length - 1, 1);
  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.candidate, null);
  assert.equal(scope.revisionSession.getAnswers().length, 1);
  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.getAnswers().length, 0);
  assert.equal(scope.compositionInput().suggestions.some(item => item.id === 'api-suggestion-1'), false);
  assert.equal(fixture.field('prompt').value, prompt);
});

test('using the original text as an edited preview still records Undo and consumes all staged details', async () => {
  const prompt = 'Explain photosynthesis to a beginner.';
  const fixture = controller(prompt), scope = fixture.context;
  scope.original = null;
  scope.promptEdited = () => {};
  vm.runInContext(['captureWorkspace', 'restoreWorkspace', 'rememberWizardChange', 'changePrompt'].map(functionSource).join('\n'), scope);
  const binding = source.match(/^\$\('use-revision'\)\.addEventListener\('click', \(\) => \{[^]*?^\}\);/m);
  assert.ok(binding); vm.runInContext(binding[0], scope);
  await scope.runReview();
  const instruction = 'Use one example from a backyard garden.';
  scope.apiSelectedInstructions.push({ id: 'api-suggestion-1', text: instruction });
  scope.revisionSession.setAnswer('example', 'What example would help?', 'A seedling.');
  assert.ok(scope.generateRevision().text.includes(instruction));
  scope.revisionSession.editCandidate(prompt);
  fixture.field('revised-prompt').value = prompt;

  const historyLength = scope.history.length;
  fixture.field('use-revision').click();
  assert.equal(scope.history.length, historyLength + 1);
  assert.equal(fixture.field('prompt').value, prompt);
  assert.equal(scope.revisionSession.candidate, null);
  assert.equal(scope.revisionSession.getAnswers().length, 0);
  assert.equal(scope.apiSelectedInstructions.length, 0);

  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.candidate.text, prompt);
  assert.equal(scope.revisionSession.getAnswers()[0].answer, 'A seedling.');
  assert.equal(scope.apiSelectedInstructions[0].text, instruction);
  fixture.field('use-revision').click();
  assert.doesNotMatch(scope.generateRevision().text, /backyard garden|A seedling/);
});

test('refining a stale preview goes to Build without replacing manual edits', async () => {
  const fixture = controller('Explain photosynthesis.'), scope = fixture.context;
  const routes = [];
  scope.goTo = (...route) => routes.push(route);
  await scope.runReview(); scope.generateRevision();
  const edited = 'Explain photosynthesis using my exact example.';
  scope.revisionSession.editCandidate(edited);
  scope.revisionSession.setAnswer('audience', 'Who will read this?', 'First-year students.');
  const binding = source.match(/^\$\('back-to-answers'\)\.addEventListener\('click', \(\) => \{[^]*?^\}\);/m);
  assert.ok(binding); vm.runInContext(binding[0], scope);
  fixture.field('back-to-answers').click();
  assert.deepEqual(routes.at(-1), ['review-area', 'generate-revision']);
  assert.equal(scope.revisionSession.candidate.text, edited);
  assert.equal(fixture.confirmations.length, 0, 'Navigating does not attempt a rebuild');
});

test('a conflict in kept AI wording sends manual recovery to its own editor', () => {
  const fixture = controller('Help me debug this Java function. Give hints only.'), scope = fixture.context;
  const instruction = fixture.field('kept-api-suggestion-1');
  instruction.value = 'Also provide the corrected code.';
  scope.apiSelectedInstructions.push({ id: 'api-suggestion-1', text: instruction.value });
  const finding = analyzePrompt(scope.analysisInput(), snapshot).findings.find(item => item.id === 'help-boundary-conflict');
  const evidence = finding?.evidence.find(item => item.origin === 'suggestion');
  assert.ok(evidence);
  scope.activeProblem = { source: 'draft', finding };
  scope.document.querySelectorAll = selector => selector.includes('#saved-ai-instructions textarea') ? [instruction] : [];
  instruction.closest = () => null;
  const routes = [];
  scope.goTo = (...route) => routes.push(route);
  vm.runInContext(functionSource('editProblemWording'), scope);
  scope.editProblemWording(evidence);
  assert.deepEqual(routes, [['review-area', instruction.id]]);
  assert.equal(instruction.value.slice(instruction.selectionStart, instruction.selectionEnd), evidence.text);
});

test('the actual API callback reuses the required task editor, builds once and Undo restores missing intent', async () => {
  const fixture = controller('help'), scope = fixture.context;
  scope.history = []; scope.original = null; scope.guidanceLevel = 'beginner';
  scope.promptBuilderState = sanitizePromptBuilder({ selected: ['context'], values: { context: 'Biology class.' } });
  scope.createNativeCompanion = () => ({});
  scope.createApiAssistance = value => ({ ...value, clear() {} });
  vm.runInContext(['captureWorkspace', 'restoreWorkspace', 'rememberWizardChange', 'rememberOriginal'].map(functionSource).join('\n'), scope);
  const wiring = source.match(/^apiAssistance = createApiAssistance\(\{[^]*?^\}\);/m);
  assert.ok(wiring); vm.runInContext(wiring[0], scope);
  await scope.runReview(); fixture.assertNoControllerError();
  const task = scope.activeQuestions.find(question => question.id === 'task');
  assert.ok(task?.requiredForReadiness);
  scope.apiAssistance.onKeepDetails({
    answers: [{ questionId: task.id, question: task.prompt, answer: 'Explain photosynthesis.', answerRole: task.answerRole }],
    suggestions: [],
  });
  assert.equal(scope.revisionSession.getAnswers()[0].answerRole, 'task', 'The main callback forwards the local answer role');
  assert.equal(scope.refinementCards.filter(card => card.question?.id === 'task').length, 1, 'The existing task editor owns the answer');
  assert.equal(scope.refinementCards.find(card => card.question?.id === 'task').answer.answer, 'Explain photosynthesis.');
  const candidate = scope.generateRevision(); fixture.assertNoControllerError();
  assert.ok(candidate); assert.equal(scope.revisionSession.canUse(scope.compositionInput()), true);
  assert.equal(scope.analysisRecord.analysis.findings.some(finding => finding.id === 'task-clarity'), false);
  assert.equal(candidate.text.split('Explain photosynthesis.').length - 1, 1);
  assert.equal(candidate.text.split('Biology class.').length - 1, 1);
  assert.equal(scope.refinementCards.filter(card => card.question?.id === 'task').length, 1);
  assert.equal(scope.refinementCards.find(card => card.question?.id === 'task').kind, 'answer');
  assert.equal(fixture.field('prompt').value, 'help');
  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.candidate, null);
  assert.equal(scope.revisionSession.getAnswers()[0].answerRole, 'task');
  scope.restoreWorkspace(scope.history.pop());
  assert.equal(scope.revisionSession.getAnswers().length, 0);
  assert.equal(scope.analysisRecord.analysis.readiness.status, 'clarify');
  assert.equal(scope.generateRevision(), undefined, 'Undo restores the genuine missing-task requirement');
  fixture.assertNoControllerError();
  assert.equal(fixture.field('prompt').value, 'help');
});
