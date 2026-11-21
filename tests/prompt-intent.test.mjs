import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretTask, review } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';

const reported = 'okay, can you give me a draft prompt to send to the wizard?\n\nAdditional context: i am working within codex on the AI librarian plugin!';

test('reported prompt-drafting request stays separate from project context and measured coding evidence', () => {
  const r = review({ prompt: reported }, { models: [{ id: 'example', name: 'Example', family: 'Example', configuration: null }] });
  assert.equal(r.interpretation.taskId, 'prompt_drafting');
  assert.equal(r.interpretation.metric, null);
  assert.deepEqual(r.audit.profile.activeMetrics, []);
  assert.equal(r.ranking.length, 0);
  assert.equal(r.unranked[0].fitLabel, null);
  assert.equal(r.audit.input.prompt, reported);
  assert.ok(r.questions.some(q => q.id === 'prompt-purpose' && q.optional));
});

test('prompt deliverables take priority over the code, debugging and research topics they mention', () => {
  for (const prompt of [
    'Write a prompt I can use to build my Chrome extension.',
    'Generate a debugging prompt for this code.',
    'Please help me draft a system prompt to review software changes.',
    'Can you give me a natural language prompt to research battery designs?',
    'Write a code review prompt for a Chrome extension.',
    'Improve this prompt: explain the existing function without changing it.',
  ]) {
    const r = interpretTask(prompt);
    assert.equal(r.taskId, 'prompt_drafting', prompt);
    assert.equal(r.metric, null, prompt);
  }
});

test('a prompt mentioned as an input or code artifact does not become the requested deliverable', () => {
  for (const prompt of [
    'Write code using this prompt: build a Chrome extension.',
    'Write code for this prompt: build a Chrome extension.',
    'Write a function that prompts the user for a name.',
    'Create a command prompt app in JavaScript.',
    'Write a prompt parser function in JavaScript.',
    'Create a prompt wizard extension.',
    'Do not write a prompt. Write code for my extension.',
  ]) {
    assert.equal(interpretTask(prompt).taskId, 'coding', prompt);
  }
  assert.equal(interpretTask('Find the bug in this function. The text contains "write a prompt".').taskId, 'debugging');
});

test('a routing destination does not supply an unstated downstream purpose', () => {
  for (const prompt of [reported, 'Please draft a prompt to submit to ChatGPT.']) {
    const r = review({ prompt });
    assert.equal(r.questions.filter(q => q.id === 'prompt-purpose').length, 1, prompt);
    assert.equal(r.questions.some(q => q.id === 'context'), false, 'Avoid asking two versions of a missing-purpose question');
    assert.ok(!r.questions.find(q => q.id === 'prompt-purpose').prompt.includes('AI Librarian'));
  }
});

test('explicit downstream tasks suppress the missing-purpose question', () => {
  for (const prompt of [
    'Draft a prompt to compare model recommendations for a coding task.',
    'Draft a prompt that will compare model recommendations for a coding task.',
    'Generate a debugging prompt for this code.',
    'Write a prompt I can use to build my Chrome extension.',
  ]) assert.equal(review({ prompt }).questions.some(q => q.id === 'prompt-purpose'), false, prompt);
});

test('context support preferences and explicit task corrections remain in control', () => {
  assert.equal(review({ prompt: reported, preferences: { offerContext: false } }).questions.some(q => q.id === 'prompt-purpose'), false);
  const corrected = review({ prompt: reported, taskOverride: 'debugging' });
  assert.equal(corrected.interpretation.taskId, 'debugging');
  assert.equal(corrected.interpretation.metric, 'coding');
  assert.equal(corrected.questions.some(q => q.id === 'prompt-purpose'), false);
});

test('compose then review preserves prompt-drafting intent despite nested code context', () => {
  for (const input of [
    { prompt: reported, context: 'Write code for the AI Librarian Chrome extension, and fix the bug in its parser.' },
    { prompt: 'Write a prompt I can use to build my Chrome extension.', context: 'The code contains a bug in a JavaScript function.' },
    { prompt: 'Generate a debugging prompt for this code.', context: 'Find the bug in this function and implement a fix.' },
  ]) {
    const composed = composePrompt(input);
    assert.ok(composed.text.startsWith('Task:\n'));
    const r = review({ prompt: composed.text });
    assert.equal(r.interpretation.taskId, 'prompt_drafting', composed.text);
    assert.equal(r.interpretation.metric, null);
    assert.deepEqual(r.audit.profile.activeMetrics, []);
    assert.equal(r.ranking.length, 0);
    assert.equal(r.audit.input.prompt, composed.text);
  }
});

test('the leading Task wrapper does not turn an ordinary code request into prompt drafting', () => {
  const composed = composePrompt({ prompt: 'Write code using this prompt: build a Chrome extension.' });
  assert.equal(interpretTask(composed.text).taskId, 'coding');
  assert.equal(interpretTask('Task: Write code\nDraft a prompt to explain a function.').taskId, 'explain_code');
});
