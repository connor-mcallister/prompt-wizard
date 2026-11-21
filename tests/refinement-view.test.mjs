import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildRefinementView } from '../extension/core/refinement-view.js';
import { review } from '../extension/core/review.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const finding = (id, questionId, extra = {}) => ({
  id, title: `Check ${id}`, status: 'review', priority: 3,
  ...(questionId ? { clarification: { id: questionId, prompt: `Clarify ${questionId}`, answerRole: 'context' } } : {}), ...extra,
});

test('a flagged task and its input are one card, with no second answer editor', () => {
  const result = review({ prompt: 'help' }, snapshot);
  const answer = { questionId: 'task', question: result.questions[0].prompt, answerRole: 'task', answer: 'Explain photosynthesis.' };
  const view = buildRefinementView({ analysis: result.analysis, questions: result.questions, answers: [answer] });
  assert.equal(view.cards.length, 1);
  const card = view.cards[0];
  assert.equal(card.kind, 'clarification');
  assert.equal(card.finding.id, 'task-clarity');
  assert.equal(card.question.id, 'task');
  assert.equal(card.question.requiredForReadiness, true);
  assert.equal(card.answer.answer, answer.answer);
  assert.equal(view.requiredCount, 1);
  assert.equal(view.retainedAnswerCount, 0);
});

test('overlapping findings and duplicated question records retain one clarification form', () => {
  const a = finding('subject-clarity', 'subject'), b = finding('shared-context', 'subject', { priority: 1 });
  const view = buildRefinementView({ analysis: { findings: [a, b, a] }, questions: [{ id: 'subject', prompt: 'Name the subject.' }, { id: 'subject', prompt: 'Name the subject.' }] });
  assert.equal(view.cards.length, 1);
  assert.equal(view.cards[0].question.id, 'subject');
  assert.equal(view.cards[0].finding.id, 'shared-context');
  assert.deepEqual(view.cards[0].relatedFindings.map(item => item.id), ['subject-clarity', 'shared-context']);
});

test('a resolved clarification stays editable once after active issues in the same flow', () => {
  const sessionAnswer = { questionId: 'task', question: 'What should the recipient do?', answerRole: 'task', answer: 'Compare two storage strategies.' };
  const view = buildRefinementView({ analysis: { findings: [finding('audience-context', 'audience')] }, questions: [{ id: 'audience', prompt: 'Who is this for?' }], answers: [sessionAnswer, { ...sessionAnswer, answer: 'Explain photosynthesis.' }] });
  assert.deepEqual(view.cards.map(card => card.kind), ['clarification', 'answer']);
  assert.equal(view.cards[1].question.id, 'task');
  assert.equal(view.cards[1].question.answerRole, 'task');
  assert.equal(view.cards[1].answer.answer, 'Explain photosynthesis.');
  assert.equal(view.retainedAnswerCount, 1);
});

test('a help-boundary decision groups the finding and existing choice into one card', () => {
  const help = finding('help-boundary-conflict', null, { priority: 1, status: 'needs_attention' });
  const view = buildRefinementView({ analysis: { findings: [help] }, questions: [{ id: 'help-boundary', prompt: 'How much help?', options: ['Feedback', 'Hints', 'Full answer'] }] });
  assert.equal(view.cards.length, 1);
  assert.equal(view.cards[0].kind, 'decision');
  assert.equal(view.cards[0].finding.id, help.id);
  assert.equal(view.cards[0].question.id, 'help-boundary');
});

test('supporting cautions remain accessible without repeating them as main decisions', () => {
  const input = { analysis: { findings: [finding('learning-ownership'), finding('learning-evidence-gap'), finding('length-conflict', null, { status: 'needs_attention' }), finding('leading-premise')] } };
  const view = buildRefinementView(input);
  assert.deepEqual(view.cards.map(card => card.finding.id), ['length-conflict', 'leading-premise']);
  assert.deepEqual(view.supportingFindings.map(item => item.id), ['learning-ownership', 'learning-evidence-gap']);
  const all = [...view.cards.flatMap(card => card.relatedFindings), ...view.supportingFindings].map(item => item.id).sort();
  assert.deepEqual(all, input.analysis.findings.map(item => item.id).sort());
});

test('the first three cards prioritize required clarification and keep every later point reachable', () => {
  const findings = Array.from({ length: 7 }, (_, index) => finding(`point-${index}`, `answer-${index}`, { priority: index }));
  findings.push(finding('task-clarity', 'task', { priority: 0, status: 'needs_attention', clarification: { id: 'task', prompt: 'Name the task.', requiredForReadiness: true } }));
  const view = buildRefinementView({ analysis: { findings } });
  assert.equal(view.primaryCards.length, 3);
  assert.equal(view.primaryCards[0].question.id, 'task');
  assert.equal(view.moreCards.length, 5);
  assert.equal(view.moreCount, 5);
  assert.equal(view.cards.length, 8);
  assert.equal(new Set(view.cards.map(card => card.question.id)).size, 8);
});

test('skipping a question hides that form without pretending its findings were resolved', () => {
  const a = finding('material-missing', 'material'), b = finding('missing-context', 'material');
  const view = buildRefinementView({ analysis: { findings: [a, b] }, questions: [{ id: 'material', prompt: 'Include the material.' }], skippedQuestionIds: ['material'] });
  assert.deepEqual(view.cards, []);
  assert.deepEqual(view.supportingFindings.map(item => item.id), ['material-missing', 'missing-context']);
  assert.ok(view.supportingFindings.every(item => item.status === 'review'));
});

test('legacy questions and unanswered finding clarifications stay available once without mutation', () => {
  const input = { analysis: { findings: [finding('subject-clarity', 'subject')] }, questions: [{ id: 'context', prompt: 'What background matters?' }] };
  const before = structuredClone(input), view = buildRefinementView(input);
  assert.deepEqual(view.cards.map(card => card.question.id), ['subject', 'context']);
  assert.deepEqual(input, before);
  view.cards[0].question.prompt = 'Changed presentation';
  view.cards[0].finding.title = 'Changed title';
  assert.deepEqual(input, before);
  assert.deepEqual(buildRefinementView().cards, []);
});

test('a distinct follow-up question is not discarded just because it refers to the same finding', () => {
  const input = { analysis: { findings: [finding('subject-clarity', 'subject')] }, questions: [
    { id: 'subject', prompt: 'Name the subject.', findingId: 'subject-clarity' },
    { id: 'context', prompt: 'What background should be considered?', findingId: 'subject-clarity' },
  ] };
  const view = buildRefinementView(input);
  assert.deepEqual(view.cards.map(card => card.question.id), ['subject', 'context']);
  assert.equal(view.cards.flatMap(card => card.relatedFindings).filter(item => item.id === 'subject-clarity').length, 1);
});
