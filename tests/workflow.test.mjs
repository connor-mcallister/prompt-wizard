import test from 'node:test';
import assert from 'node:assert/strict';
import { comparisonSignature, newDraftWorkspace, hasSessionWork } from '../extension/core/workflow.js';
import { RevisionSession } from '../extension/core/revision-session.js';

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
