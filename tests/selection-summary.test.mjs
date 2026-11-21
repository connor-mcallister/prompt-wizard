import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptDetails, PROMPT_BUILDER_OPTIONS } from '../extension/core/prompt-builder.js';
import { describeNextAdditions, describeBuiltAdditions } from '../extension/core/selection-summary.js';
import { RevisionSession } from '../extension/core/revision-session.js';

const source = (state, suggestions = []) => {
  const details = buildPromptDetails(state);
  return { prompt: 'Explain the supplied alternatives.', ...details, suggestions: [...details.suggestions, ...suggestions] };
};

test('next-preview summary counts only selected composable details and checked nonblank extra instructions', () => {
  const state = {
    selected: ['goal', 'context', 'audience', 'format', 'evidence'],
    values: {
      goal: 'Explain how the alternatives differ.', context: 'For our class project.',
      audience: 'A reader new to the topic.', format: 'table', evidence: '  ',
      constraints: 'Stored but unselected limit.',
    },
  };
  const extras = [
    { id: 'extra-example', text: 'Use one small example.', selected: true },
    { id: 'extra-unselected', text: 'A stored but unchecked instruction.', selected: false },
    { id: 'extra-empty', text: '  ', selected: true },
  ];
  const before = structuredClone({ state, extras }), input = source(state, extras);
  const summary = describeNextAdditions(state, input.suggestions);
  const session = new RevisionSession(), candidate = session.generate(input);
  assert.equal(summary.includedCount, 5); assert.equal(summary.incompleteCount, 1);
  assert.match(summary.text, /Goal, Background, Audience, Answer format, 1 extra instruction/);
  assert.match(summary.text, /1 detail needs text/);
  assert.equal(candidate.record.inputRecord.goal, state.values.goal);
  assert.deepEqual(candidate.record.inputRecord.context, [state.values.context]);
  assert.deepEqual(candidate.record.inputRecord.suggestions.map(item => item.id), ['builder-audience', 'builder-format', 'extra-example']);
  assert.ok(candidate.text.includes(state.values.audience));
  assert.ok(!candidate.text.includes(state.values.constraints));
  assert.ok(!candidate.text.includes(extras[1].text));
  assert.deepEqual({ state, extras }, before);
});

test('incomplete choices are explained without adding empty fields, placeholders or inferred facts', () => {
  const state = { selected: ['goal', 'format'], values: { goal: ' ', formatDetail: 'A stored layout with no selected format.' } };
  const summary = describeNextAdditions(state);
  assert.equal(summary.includedCount, 0); assert.equal(summary.incompleteCount, 2);
  assert.match(summary.text, /2 details need text/);
  assert.doesNotMatch(summary.text, /For the next preview:/);
  const candidate = new RevisionSession().generate(source(state));
  assert.equal(candidate.record.inputRecord.goal, '');
  assert.deepEqual(candidate.record.inputRecord.suggestions, []);
  assert.ok(!candidate.text.includes(state.values.formatDetail));
  for (const option of PROMPT_BUILDER_OPTIONS) assert.ok(!candidate.text.includes(option.placeholder));
  assert.deepEqual(describeNextAdditions({ selected: [], values: { audience: 'Saved for later.' } }), { text: '', includedCount: 0, incompleteCount: 0 });
  assert.equal(describeBuiltAdditions(null), '');
});

test('built-preview summary retains its captured inputs when new choices require rebuilding', () => {
  const initial = { selected: ['goal', 'context', 'audience'], values: { goal: 'Compare the two supplied approaches.', context: 'For my workshop.', audience: 'Workshop participants.' } };
  const extras = [{ id: 'extra-example', text: 'Use a small illustrative example.', selected: true }];
  const session = new RevisionSession(), candidate = session.generate(source(initial, extras));
  const recordBefore = structuredClone(candidate.record.inputRecord);
  const builtBefore = describeBuiltAdditions(candidate);
  assert.match(builtBefore, /^Optional inputs used for this build:/);
  assert.match(builtBefore, /Goal, Background, Audience, 1 extra instruction/);
  assert.doesNotMatch(builtBefore, /changed|edited/);

  const future = structuredClone(initial);
  future.selected = ['goal', 'context', 'format']; future.values.format = 'table';
  const futureInput = source(future, extras);
  assert.equal(session.isStale(futureInput), true);
  assert.match(describeNextAdditions(future, futureInput.suggestions).text, /Answer format/);
  assert.doesNotMatch(describeNextAdditions(future, futureInput.suggestions).text, /Audience/);
  const oldBuild = describeBuiltAdditions(candidate, { stale: session.isStale(futureInput) });
  assert.match(oldBuild, /Audience/); assert.doesNotMatch(oldBuild, /Answer format/);
  assert.match(oldBuild, /inputs changed; rebuild to use the new choices/);
  assert.deepEqual(candidate.record.inputRecord, recordBefore);

  const rebuilt = session.generate(futureInput);
  assert.match(describeBuiltAdditions(rebuilt), /Answer format/);
  assert.doesNotMatch(describeBuiltAdditions(rebuilt), /Audience|inputs changed/);
});

test('manual preview edits label the summary as build history rather than certifying current wording', () => {
  const state = { selected: ['context', 'format'], values: { context: 'For my class project.', format: 'bullets' } };
  const session = new RevisionSession(), candidate = session.generate(source(state));
  const edited = 'Explain photosynthesis in one short paragraph.';
  session.editCandidate(edited);
  assert.equal(candidate.text, edited);
  assert.ok(!candidate.text.includes(state.values.context));
  const summary = describeBuiltAdditions(candidate);
  assert.match(summary, /^Optional inputs used for this build: Background, Answer format\./);
  assert.match(summary, /You edited this preview; check its current wording/);
  assert.doesNotMatch(summary, /currently includes|current preview contains|verified|complete/i);
  assert.equal(session.isStale(source(state)), false, 'Editing the preview is separate from changing composition inputs');
  assert.match(describeBuiltAdditions(candidate, { stale: true }), /inputs changed; rebuild/);
});
