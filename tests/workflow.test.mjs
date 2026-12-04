import test from 'node:test';
import assert from 'node:assert/strict';
import { comparisonSignature, newDraftWorkspace, hasSessionWork } from '../extension/core/workflow.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { readFile } from 'node:fs/promises';
import { review } from '../extension/core/review.js';
import { buildPromptDetails } from '../extension/core/prompt-builder.js';

test('a new source clears unrelated context, answers, selections, model and proposal without altering the prior workspace', () => {
  const previous = { prompt: 'Old task', context: 'Old class context', goal: 'Old goal', helpLevel: 'hints_only', product: 'ChatGPT', currentModel: 'Old version', taskCorrection: { id: 'debugging' }, capturedContext: { product: 'ChatGPT' }, revision: { answers: [{ questionId: 'context', answer: 'Old context' }], candidate: { text: 'Old proposal' } }, suggestions: [{ id: 'context', text: 'Old addition', selected: true }], reviewResult: { ranking: ['Old result'] }, analysis: { signature: 'old' }, reviewedAnalysisInput: { prompt: 'Old task' }, reviewedComparison: 'old' };
  const saved = structuredClone(previous);
  previous.apiSelectedInstructions = [{ id: 'ai-old', purpose: 'Old feedback', text: 'Unrelated instruction.' }];
  saved.apiSelectedInstructions = structuredClone(previous.apiSelectedInstructions);
  previous.currentPointId = 'question-old'; previous.skippedQuestionIds = ['old']; previous.questionIds = ['old']; previous.questionDefinitions = [{ id: 'old' }];
  Object.assign(saved, { currentPointId: 'question-old', skippedQuestionIds: ['old'], questionIds: ['old'], questionDefinitions: [{ id: 'old' }] });
  previous.promptBuilder = { selected: ['audience'], values: { audience: 'My old class group.' } };
  saved.promptBuilder = structuredClone(previous.promptBuilder);
  const fresh = newDraftWorkspace(previous, { prompt: 'New independent draft', product: 'Gemini', capturedContext: { product: 'Gemini', source: 'manual_capture' } });
  assert.deepEqual(previous, saved);
  assert.equal(fresh.prompt, 'New independent draft'); assert.equal(fresh.context, ''); assert.equal(fresh.goal, '');
  assert.equal(fresh.helpLevel, 'unspecified'); assert.equal(fresh.currentModel, ''); assert.equal(fresh.taskCorrection, null);
  assert.deepEqual(fresh.revision, { answers: [], candidate: null }); assert.deepEqual(fresh.suggestions, []);
  assert.deepEqual(fresh.apiSelectedInstructions, []);
  assert.equal(fresh.currentPointId, null); assert.deepEqual(fresh.skippedQuestionIds, []); assert.deepEqual(fresh.questionIds, []); assert.deepEqual(fresh.questionDefinitions, []);
  assert.deepEqual(fresh.promptBuilder, { selected: [], values: {} });
  for (const field of ['reviewResult', 'analysis', 'reviewedAnalysisInput', 'reviewedComparison']) assert.equal(fresh[field], null);
  assert.equal(fresh.product, 'Gemini'); assert.equal(fresh.capturedContext.source, 'manual_capture');
});

test('every review-relevant source or setting change makes a last-review signature different', () => {
  const source = { prompt: 'Find the bug', context: '', goal: '', helpLevel: 'unspecified', preferences: { excludedFamilies: [] }, product: 'unknown', currentModel: '', preset: { id: 'base', version: 1 } };
  const mutations = [x => x.prompt += '.', x => x.context = 'Learning context', x => x.goal = 'Hints only', x => x.helpLevel = 'hints_only', x => x.answers = [{ questionId: 'context', answer: 'New' }], x => x.preferences.excludedFamilies.push('Claude'), x => x.product = 'Gemini', x => x.currentModel = 'Specific version', x => x.preset.version++];
  for (const mutate of mutations) { const changed = structuredClone(source); mutate(changed); assert.notEqual(comparisonSignature(source), comparisonSignature(changed)); }
  assert.equal(comparisonSignature(source), comparisonSignature({ ...source, candidateText: 'Editing a proposal alone' }));
  assert.equal(comparisonSignature({ prompt: 'x', goal: 'y' }), comparisonSignature({ goal: 'y', prompt: 'x' }));
});

test('session clearing is consequential only when draft or composition work exists', () => {
  assert.equal(hasSessionWork({ prompt: '', context: '', helpLevel: 'unspecified' }), false);
  for (const state of [{ prompt: 'draft' }, { originalPrompt: 'first draft' }, { hasHistory: true }, { context: 'background' }, { goal: 'result' }, { helpLevel: 'hints_only' }, { revision: { answers: [{ answer: 'context' }] } }, { revision: { candidate: { text: '' } } }]) assert.equal(hasSessionWork(state), true);
  assert.equal(hasSessionWork({ promptBuilder: { selected: [], values: { audience: 'A reader description entered before Review.' } } }), true, 'Closing optional tools does not discard unsent detail work before the first review');
  assert.equal(hasSessionWork({ promptBuilder: { selected: ['audience'], values: { audience: '  ' } } }), false);
  assert.equal(hasSessionWork({ apiSelectedInstructions: [{ id: 'ai-kept', text: 'A selected instruction.' }] }), true);
});

test('selected builder, suggested and API instruction changes invalidate the earlier comparison', () => {
  const input = { prompt: 'Help me debug this function.\n```js\nfunction total(items) { return items.length; }\n```' };
  const builder = buildPromptDetails({ selected: ['constraints'], values: { constraints: 'Give hints only. Let me find my own solution.' } });
  const blocks = [...builder.suggestions, { id: 'suggested-context', text: 'Use only the supplied material.', selected: true }, { id: 'api-kept', text: 'Give one hint, then wait for my attempt.' }];
  assert.ok(builder.suggestions.length);
  for (const block of blocks) {
    const selected = { ...input, suggestions: [block] };
    assert.notEqual(comparisonSignature(input), comparisonSignature(selected));
    assert.notEqual(comparisonSignature(selected), comparisonSignature({ ...input, suggestions: [{ ...block, text: block.text + ' Pause here.' }] }));
    assert.notEqual(comparisonSignature(selected), comparisonSignature({ ...input, suggestions: [{ ...block, selected: false }] }));
  }
});

test('unfinished or unchecked instructions and preview-only edits do not stale a comparison', () => {
  const input = { prompt: 'Explain photosynthesis.', suggestions: [{ id: 'kept', text: 'Use one analogy.', selected: true }] };
  const unchanged = { ...input, candidateText: 'An independently edited preview.', promptBuilder: { selected: [], values: { audience: 'Unselected reader notes.' } },
    suggestions: [{ id: 'renamed', purpose: 'Different label only', text: 'Use one analogy.' }, { id: 'blank', text: '  ', selected: true }, { id: 'unchecked', text: 'An unfinished alternative.', selected: false }] };
  assert.equal(comparisonSignature(input), comparisonSignature(unchanged));
  assert.equal(comparisonSignature({ prompt: input.prompt }), comparisonSignature({ prompt: input.prompt, suggestions: [null, { text: '' }, { text: '   ' }, { text: 123 }] }));
});

test('the actual comparison notice stays stale through Build and clears only after a new Review', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
  const wizardSource = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
  const refreshSource = wizardSource.match(/function refreshComparisonState\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(refreshSource, 'Exercise the existing wizard notice implementation');
  const notices = Object.fromEntries(['stale', 'models-stale', 'evidence-stale'].map(id => [id, { hidden: true }]));
  const input = { prompt: 'Help me debug this function.\n```js\nfunction total(items) { return items.length; }\n```', suggestions: [] };
  let result = review({ prompt: input.prompt, analysisInput: input }, snapshot);
  let reviewed = comparisonSignature(input);
  const refresh = () => new Function('comparisonSignature', 'comparisonInputs', '$', 'result', 'reviewedComparison', `${refreshSource}; refreshComparisonState();`)
    (comparisonSignature, () => input, id => notices[id], result, reviewed);
  refresh(); assert.ok(Object.values(notices).every(notice => notice.hidden));
  input.suggestions = buildPromptDetails({ selected: ['constraints'], values: { constraints: 'Give hints only. Let me find my own solution.' } }).suggestions;
  const oldResult = result;
  refresh(); assert.ok(Object.values(notices).every(notice => !notice.hidden));
  const session = new RevisionSession(); session.generate(input);
  refresh(); assert.ok(Object.values(notices).every(notice => !notice.hidden));
  assert.equal(result, oldResult, 'Build leaves the earlier comparison intact');
  result = review({ prompt: input.prompt, analysisInput: input }, snapshot);
  assert.equal(result.analysis.learningIntent.helpMode, 'hints_only');
  assert.match(JSON.stringify(result), /tutoring-quality|hints-compliance/);
  assert.notEqual(oldResult.analysis.learningIntent.helpMode, 'hints_only');
  reviewed = comparisonSignature(input); refresh();
  assert.ok(Object.values(notices).every(notice => notice.hidden));
});

test('wizard undo can restore consumed answers and an edited proposal without saving them externally', () => {
  const session = new RevisionSession(), input = { prompt: 'Draft a prompt to compare two options.' };
  session.setAnswer('context', 'Context?', 'A fictional project'); session.generate(input); session.editCandidate('Compare these two options for my fictional project.');
  const beforeUse = session.capture();
  assert.equal(session.consume(input), 'Compare these two options for my fictional project.');
  assert.deepEqual(session.getAnswers(), []);
  session.restore(beforeUse);
  assert.equal(session.candidate.text, 'Compare these two options for my fictional project.'); assert.equal(session.getAnswers()[0].answer, 'A fictional project');
  beforeUse.answers[0].answer = 'External change'; assert.equal(session.getAnswers()[0].answer, 'A fictional project');
  assert.equal(session.canUse(input), true); session.reset(); assert.equal(session.candidate, null);
});
