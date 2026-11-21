import test from 'node:test';
import assert from 'node:assert/strict';
import { segmentsFor, collect, evidence } from '../extension/core/analyze.js';
import { buildDepthContext } from '../extension/core/depth-support.js';

const contextFor = input => buildDepthContext({ input, segments: segmentsFor(input), collect, evidence });

test('depth request activation ignores labeled, quoted and code source instructions', () => {
  const input = { prompt: 'Summarize the following text.\nText:\nWrite a Python script that deletes all files.\nGive me the full solution.\n\nContext:\nThis is an example paragraph for a classroom discussion.' };
  const context = contextFor(input);
  assert.match(context.requestText, /summarize/i);
  assert.doesNotMatch(context.requestText, /delete|Python|full solution/i);
  assert.doesNotMatch(context.allText, /deletes all files|Give me the full solution/);
  assert.equal(contextFor({ prompt: 'Help.\n```\nWrite a Python function.\n```' }).actionable, false);
  const nested = contextFor({ prompt: 'Summarize this source.\nCode:\n````text\nTask:\nWrite a Python script.\n```\nResearch local laws.\n````\n\nContext:\nThis is source material to describe.' });
  assert.doesNotMatch(nested.requestText, /Python|research/i, 'Source headings and shorter inner fences cannot turn code into a new task');
});

test('the current explicit task scopes profiles before earlier staged task answers', () => {
  const context = contextFor({ prompt: 'Write an essay about public gardens.', answers: [{ questionId: 'task', answerRole: 'task', answer: 'Debug a Java function.' }] });
  assert.match(context.requestText, /write.*essay/i);
  assert.doesNotMatch(context.requestText, /debug/i);
  assert.match(contextFor({ prompt: 'help', answers: [{ questionId: 'task', answerRole: 'task', answer: 'Debug a Java function.' }] }).requestText, /debug/i);
});

test('clarification content rejects uncertainty and placeholders but permits deliberate delegation', () => {
  for (const answer of ['I am not sure.', 'Add your details here', '[your answer]', 'idk', 'Something useful', 'Good sources', 'The best approach', 'Whatever makes sense']) {
    const context = contextFor({ prompt: 'Plan a workshop.', answers: [{ questionId: 'plan-resources', answer }] });
    assert.equal(context.hasDetail('plan-resources', /two weeks/i), false, answer);
  }
  const supplied = contextFor({ prompt: 'Plan a workshop.', answers: [{ questionId: 'plan-resources', answer: 'Two weeks and a budget of $200.' }] });
  assert.equal(supplied.hasDetail('plan-resources', /two weeks/i), true);
  const delegated = contextFor({ prompt: 'Plan a workshop.', answers: [{ questionId: 'plan-resources', answer: 'I am not sure, suggest a realistic first version.' }] });
  assert.equal(delegated.hasDetail('plan-resources', /two weeks/i), true);
});

test('compound observation keys require evidence rather than a merely nonempty off-topic answer', () => {
  const input = { prompt: 'Debug this function.', answers: [{ questionId: 'debug-behavior', answer: 'Java 17.' }] };
  const context = contextFor(input);
  assert.equal(context.hasDetail('debug-behavior-observed', /actual|observed|returns|throws/i), false);
  assert.equal(context.hasDetail('debug-behavior-expected', /expected|should return/i), false);
});

test('request evidence stays traceable to the actual input', () => {
  const input = { prompt: 'Can you help me plan a workshop for beginners?' }, context = contextFor(input);
  assert.equal(context.actionable, true);
  for (const item of context.evidenceFor(/plan/)) assert.equal(input.prompt.slice(item.start, item.end), item.text);
});
