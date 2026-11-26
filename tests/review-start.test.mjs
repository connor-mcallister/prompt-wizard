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
    if (!fields.has(id)) fields.set(id, { value: '', textContent: '', hidden: false, disabled: false, open: true });
    return fields.get(id);
  };
  field('prompt').value = prompt;
  field('help-level').value = 'unspecified';
  const checkedSuggestions = [];
  const statuses = [];
  let context;
  const scope = {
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
    updateRevisionState() {}, refreshTechnicalData() {}, showCandidate() {}, rememberWizardChange() {},
    captureWorkspace: () => ({ revision: context.revisionSession.capture(), currentPointId: context.currentPointId }),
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
  vm.runInContext(['compositionInput', 'renderQuestions', 'renderAnswers', 'renderReview', 'runReview', 'generateRevision'].map(functionSource).join('\n'), context);
  return { context, field, checkedSuggestions, statuses, assertNoControllerError() { assert.ok(!statuses.some(message => /could not finish|could not generate/i.test(message)), statuses.join('\n')); } };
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
