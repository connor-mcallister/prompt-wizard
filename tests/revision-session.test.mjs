import test from 'node:test';
import assert from 'node:assert/strict';
import { RevisionSession } from '../extension/core/revision-session.js';

const source = () => ({
  prompt: 'Find the bug in this function. Do not rewrite unrelated code.',
  context: 'This function runs in our class prototype.',
  goal: '',
  task: { taskId: 'debugging', corrected: false },
  suggestions: [{ id: 'small-fix', purpose: 'Clarify the task', text: 'Propose the smallest targeted change.' }],
});

test('generation stages a full proposal without changing source or saving an answer into the source', () => {
  const state = new RevisionSession(), input = source(), original = structuredClone(input);
  state.setAnswer('constraints', 'What must stay unchanged?', 'Keep public argument names intact.');
  const candidate = state.generate(input);
  assert.deepEqual(input, original);
  assert.equal(candidate.applied, false);
  assert.equal(candidate.record.method, 'local_template');
  assert.ok(candidate.text.includes('Keep public argument names intact.'));
  assert.ok(candidate.text.includes('Do not rewrite unrelated code.'));
  assert.equal(state.canUse(input), true);
  assert.equal(state.isStale(input), false);
});

test('every material composition input invalidates a proposal until explicitly regenerated', () => {
  const edits = [
    input => { input.prompt += ' Preserve the error message.'; },
    input => { input.context = 'Changed working context.'; },
    input => { input.goal = 'Explain the defect only.'; },
    input => { input.task.corrected = true; },
    input => { input.suggestions[0].text = 'Show only the changed lines.'; },
    input => { input.suggestions = []; },
    input => { input.answers = [{ questionId: 'more', question: 'Details?', answer: 'Extra context.' }]; },
  ];
  for (const edit of edits) {
    const state = new RevisionSession(), input = source();
    state.generate(input); edit(input);
    assert.equal(state.isStale(input), true);
    assert.equal(state.canUse(input), false);
    assert.throws(() => state.consume(input), /inputs changed/);
    state.generate(input);
    assert.equal(state.canUse(input), true);
  }
});

test('staged answers remain editable across generation and deduplicate by question ID', () => {
  const state = new RevisionSession(), input = source();
  input.answers = [{ questionId: 'constraints', question: 'Constraints?', answer: 'Earlier answer.' }];
  state.setAnswer('constraints', 'Constraints?', 'Keep names intact.');
  state.generate(input);
  assert.equal((state.candidate.text.match(/Keep names intact\./g) ?? []).length, 1);
  assert.ok(!state.candidate.text.includes('Earlier answer.'));
  state.setAnswer('constraints', 'Constraints?', 'Keep return types intact.');
  assert.equal(state.isStale(input), true);
  state.generate(input);
  assert.ok(state.candidate.text.includes('Keep return types intact.'));
  assert.ok(!state.candidate.text.includes('Keep names intact.'));
  const detached = state.getAnswers(); detached[0].answer = 'An external mutation';
  assert.equal(state.getAnswers()[0].answer, 'Keep return types intact.');
  state.removeAnswer('constraints');
  assert.equal(state.isStale(input), true);
});

test('only selected additions enter once and generation tracks the latest edit for an ID', () => {
  const state = new RevisionSession(), input = source();
  input.suggestions.push({ ...input.suggestions[0] });
  input.suggestions.push({ id: 'small-fix', purpose: 'Clarify the task', text: 'Do not change public behavior.' });
  input.suggestions.push({ id: 'not-selected', text: 'An unselected change must stay out.', selected: false });
  input.answers = [{ questionId: 'no-answer', answer: 'An unselected answer must stay out.', selected: false }];
  state.generate(input);
  assert.deepEqual(state.candidate.record.selectedSuggestionIds, ['small-fix']);
  assert.equal((state.candidate.text.match(/Do not change public behavior\./g) ?? []).length, 1);
  assert.ok(!state.candidate.text.includes('Propose the smallest targeted change.'));
  assert.ok(!state.candidate.text.includes('An unselected'));
});

test('editing a candidate affects only the proposal and consuming uses its exact edited wording', () => {
  const state = new RevisionSession(), input = source(), unchanged = structuredClone(input);
  state.setAnswer('context', 'Context?', 'Use JavaScript.');
  const candidate = state.generate(input);
  const generated = candidate.record.text;
  const edited = 'Explain this function using my manually edited wording.\n\nKeep these exact line breaks.\n';
  state.editCandidate(edited);
  assert.equal(candidate.record.text, generated);
  assert.deepEqual(input, unchanged);
  assert.equal(state.consume(input), edited);
  assert.equal(candidate.applied, true);
  assert.equal(state.candidate, null);
  assert.deepEqual(state.getAnswers(), []);
  assert.equal(state.canUse(input), false);
  assert.throws(() => state.consume(input), /Generate/);
});

test('blank proposals cannot be used and reset removes all held prompt/answer records', () => {
  const state = new RevisionSession(), input = source();
  assert.equal(state.isStale(input), false);
  assert.throws(() => state.editCandidate('x'), /Generate/);
  state.setAnswer('context', 'Context?', 'A session-only answer.');
  state.generate(input); state.editCandidate('   \n');
  assert.equal(state.canUse(input), false);
  assert.throws(() => state.consume(input), /empty/);
  state.reset();
  assert.equal(state.candidate, null);
  assert.deepEqual(state.getAnswers(), []);
  assert.ok(!JSON.stringify(state).includes(input.prompt));
  assert.ok(!JSON.stringify(state).includes('A session-only answer.'));
  state.setAnswer('context', 'Context?', 'temporary').setAnswer('context', 'Context?', ' ');
  assert.deepEqual(state.getAnswers(), []);
});

test('conflicting source instructions block consumption until an explicit help resolution is regenerated', () => {
  const state = new RevisionSession();
  const input = { prompt: 'Task:\nFind the bug in this function and suggest the smallest change that fixes it.\n\nDesired outcome:\nshould focus on finding the bug only, but not explain how to fix it' };
  state.generate(input);
  assert.equal(state.canUse(input), false);
  assert.throws(() => state.consume(input), /conflicting/);
  const chosen = { ...input, resolution: { helpLevel: 'diagnosis_only' } };
  assert.equal(state.isStale(chosen), true);
  state.generate(chosen);
  assert.equal(state.canUse(chosen), true);
  assert.ok(!state.consume(chosen).includes('suggest the smallest change that fixes it'));
});

test('manual preview edits are rechecked so they can resolve or reintroduce a conflict', () => {
  const state = new RevisionSession();
  const input = { prompt: 'Find the bug in this function.', goal: 'Do not provide a fix.' };
  state.generate(input);
  assert.equal(state.canUse(input), true);
  state.editCandidate('Find the bug. Do not provide a fix. Propose the smallest change that fixes it.');
  assert.equal(state.canUse(input), false);
  assert.throws(() => state.consume(input), /conflicting/);
  state.editCandidate('Help me locate the problem. Do not provide a fix, corrected code, or repair steps.');
  assert.equal(state.canUse(input), true);
  assert.equal(state.consume(input), 'Help me locate the problem. Do not provide a fix, corrected code, or repair steps.');
});
