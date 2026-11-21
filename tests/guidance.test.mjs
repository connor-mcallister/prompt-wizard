import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentPointId, explainJourney, guidedCardState } from '../extension/core/guidance.js';

test('optional tool editors are never counted as recommended points or navigation destinations', () => {
  const cards = [{ id: 'first', kind: 'clarification' }, { id: 'prompt-builder', kind: 'builder' }, { id: 'options', kind: 'options' }, { id: 'second', kind: 'advisory' }];
  const state = guidedCardState(cards, 'prompt-builder');
  assert.deepEqual(state.pointIds, ['first', 'second']);
  assert.equal(state.index, 0); assert.equal(state.count, 2);
  assert.equal(adjacentPointId(cards, 'first', 1), 'second');
});

const cards = [
  { id: 'question-task', kind: 'clarification', question: { requiredForReadiness: true } },
  { id: 'question-context', kind: 'answer', answer: { answer: 'A supplied fact.' } },
  { id: 'finding-help', kind: 'decision' },
  { id: 'question-example', kind: 'clarification' },
];

test('the guided sequence contains each active point and keeps retained answers separate without altering cards', () => {
  const before = structuredClone(cards);
  const state = guidedCardState(cards);
  assert.deepEqual(state, {
    pointIds: ['question-task', 'finding-help', 'question-example'], retainedIds: ['question-context'],
    currentId: 'question-task', index: 0, count: 3, hasPrevious: false, hasNext: true,
  });
  state.pointIds.pop(); state.retainedIds.push('invented');
  assert.deepEqual(cards, before);
});

test('a valid point remains current while a removed point or retained answer falls back to the first active point', () => {
  assert.deepEqual(guidedCardState(cards, 'finding-help'), {
    pointIds: ['question-task', 'finding-help', 'question-example'], retainedIds: ['question-context'],
    currentId: 'finding-help', index: 1, count: 3, hasPrevious: true, hasNext: true,
  });
  assert.equal(guidedCardState(cards, 'removed').currentId, 'question-task');
  assert.equal(guidedCardState(cards, 'question-context').currentId, 'question-task');
  assert.equal(guidedCardState(cards, 'question-example').hasNext, false);
});

test('empty and answer-only sequences have no current point or navigation', () => {
  for (const input of [[], null, [cards[1]], [null, {}, { id: ' ', kind: 'clarification' }]]) {
    const result = guidedCardState(input, 'question-task');
    assert.equal(result.currentId, null); assert.equal(result.index, -1); assert.equal(result.count, 0);
    assert.equal(result.hasPrevious, false); assert.equal(result.hasNext, false);
    assert.equal(adjacentPointId(input, 'question-task', 1), null);
  }
  assert.deepEqual(guidedCardState([cards[1]]).retainedIds, ['question-context']);
});

test('adjacent navigation clamps at either end and does not skip or resolve a card', () => {
  const before = structuredClone(cards);
  assert.equal(adjacentPointId(cards, 'question-task', 1), 'finding-help');
  assert.equal(adjacentPointId(cards, 'finding-help', -1), 'question-task');
  assert.equal(adjacentPointId(cards, 'question-example', 1), 'question-example');
  assert.equal(adjacentPointId(cards, 'question-task', -1), 'question-task');
  assert.equal(adjacentPointId(cards, 'finding-help', 'next'), 'question-example');
  assert.equal(adjacentPointId(cards, 'finding-help', 'previous'), 'question-task');
  assert.equal(adjacentPointId(cards, 'finding-help', 0), 'finding-help');
  assert.equal(adjacentPointId(cards, 'finding-help', 'unsupported'), 'finding-help');
  assert.deepEqual(cards, before);
});

test('the draft journey distinguishes an empty entry from a draft that can be reviewed', () => {
  const empty = explainJourney(), ready = explainJourney({ hasDraft: true });
  assert.equal(empty.stage, 'draft'); assert.match(empty.detail, /Paste a request or try the example/);
  assert.equal(ready.stage, 'draft'); assert.match(ready.title, /Review your draft/);
  assert.match(ready.detail, /local wording rules/);
  assert.doesNotMatch(ready.detail, /complete|verified|accurate/i);
});

test('refinement distinguishes required intent from optional points and no shown cues', () => {
  const required = explainJourney({ reviewed: true, pointCount: 3, requiredCount: 1 });
  const advisory = explainJourney({ reviewed: true, pointCount: 3 });
  const noPoints = explainJourney({ reviewed: true });
  assert.equal(required.stage, 'refine'); assert.match(required.title, /missing task detail/);
  assert.match(required.detail, /other refinements can wait/);
  assert.equal(advisory.stage, 'refine'); assert.match(advisory.detail, /optional/);
  assert.match(advisory.detail, /resolve flagged conflicts/);
  assert.doesNotMatch(advisory.detail, /all.*optional|must|required|blocked/);
  assert.equal(noPoints.stage, 'refine'); assert.match(noPoints.detail, /does not mean.*complete or verified/);
});

test('candidate recovery follows current preview state instead of earlier flags or point counts', () => {
  const base = { hasDraft: true, reviewed: true, hasCandidate: true, pointCount: 5, requiredCount: 1 };
  const cases = [
    ['stale', 'refine', /details changed.*Build/s],
    ['conflict', 'preview', /Edit one of the conflicting instructions/],
    ['clarification', 'preview', /State what the recipient should do/],
    ['empty', 'preview', /preview is empty/],
    ['none', 'preview', /Use replaces your draft; Copy copies this exact text/],
  ];
  for (const [previewReason, stage, detail] of cases) {
    const input = { ...base, previewReason }, before = structuredClone(input);
    const result = explainJourney(input);
    assert.equal(result.stage, stage); assert.match(result.detail, detail);
    assert.deepEqual(input, before);
  }
  const usable = explainJourney({ ...base, previewReason: 'none' });
  assert.doesNotMatch(usable.detail, /conflict|missing task|complete|accurate|verified/);
});

test('an absent candidate ignores obsolete preview flags and an unknown candidate state does not promise availability', () => {
  assert.equal(explainJourney({ hasDraft: true, previewReason: 'conflict' }).stage, 'draft');
  const unknown = explainJourney({ hasCandidate: true, previewReason: 'unexpected' });
  assert.equal(unknown.stage, 'preview'); assert.match(unknown.detail, /availability message/);
  assert.doesNotMatch(unknown.detail, /ready to use|ready to copy|conflict/);
});
