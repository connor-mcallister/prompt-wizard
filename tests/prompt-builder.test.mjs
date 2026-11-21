import test from 'node:test';
import assert from 'node:assert/strict';
import { PROMPT_BUILDER_OPTIONS, FORMAT_OPTIONS, sanitizePromptBuilder, buildPromptDetails, describePromptDetails } from '../extension/core/prompt-builder.js';
import { composePrompt } from '../extension/core/compose.js';

test('general prompt choices stay bounded and start without selected instructions or invented detail', () => {
  assert.equal(PROMPT_BUILDER_OPTIONS.length, 7);
  assert.equal(new Set(PROMPT_BUILDER_OPTIONS.map(option => option.id)).size, 7);
  assert.equal(FORMAT_OPTIONS.length + 1, 7, 'The unselected format placeholder also counts as a choice');
  assert.deepEqual(buildPromptDetails(), { goal: '', context: '', suggestions: [] });
  assert.deepEqual(buildPromptDetails({ selected: PROMPT_BUILDER_OPTIONS.map(option => option.id) }), { goal: '', context: '', suggestions: [] });
});

test('turning an option off omits its detail without erasing the editable value or changing the caller', () => {
  const state = { selected: ['goal'], values: { goal: 'Find the unclear parts.', context: 'My class project.', audience: 'A novice reader', format: 'table', formatDetail: 'Use two columns.' } };
  const before = structuredClone(state), normalized = sanitizePromptBuilder(state);
  const details = buildPromptDetails(state);
  assert.equal(details.goal, 'Find the unclear parts.'); assert.equal(details.context, ''); assert.deepEqual(details.suggestions, []);
  assert.equal(normalized.values.context, 'My class project.'); assert.equal(normalized.values.audience, 'A novice reader');
  assert.equal(normalized.values.format, 'table'); assert.equal(normalized.values.formatDetail, 'Use two columns.');
  normalized.values.audience = 'Changed elsewhere'; normalized.selected.push('context');
  assert.deepEqual(state, before);
});

test('selected general details preserve exact wording once through full prompt composition and another build', () => {
  const values = {
    goal: '  Help me compare the supplied alternatives.  ', context: 'This is for a small class project.\nKeep the labels “A” and “B”.',
    audience: 'A beginner\nPreserve my own wording.', constraints: 'Use only the facts supplied.\nKeep it under 150 words.',
    success: 'I can explain why a choice fits my stated priorities.', evidence: 'Link important claims to supplied sources.\nMark missing evidence as unknown.',
    format: 'table', formatDetail: 'Columns: option, reason, remaining question.',
  };
  const details = buildPromptDetails({ selected: PROMPT_BUILDER_OPTIONS.map(option => option.id), values });
  const first = composePrompt({ prompt: 'Compare these two alternatives.', ...details });
  const second = composePrompt({ prompt: first.text, ...details });
  for (const id of ['goal', 'context', 'audience', 'constraints', 'success', 'evidence', 'formatDetail']) {
    const supplied = values[id].trim();
    assert.equal(first.text.split(supplied).length - 1, 1, id);
    assert.equal(second.text.split(supplied).length - 1, 1, `${id} after another build`);
  }
  assert.equal(second.text, first.text);
});

test('known formats use only an explicit choice, while a custom format requires its supplied detail', () => {
  assert.deepEqual(buildPromptDetails({ selected: ['format'], values: { formatDetail: 'Keep a two-column layout.' } }).suggestions, []);
  assert.deepEqual(buildPromptDetails({ selected: ['format'], values: { format: 'custom', formatDetail: '   ' } }).suggestions, []);
  const custom = buildPromptDetails({ selected: ['format'], values: { format: 'custom', formatDetail: '  Use my labels:\nQuestion | Evidence  ' } });
  assert.equal(custom.suggestions[0].text, 'Response format:\nUse my labels:\nQuestion | Evidence');
  const known = buildPromptDetails({ selected: ['format'], values: { format: 'bullets', formatDetail: 'At most four points.' } });
  assert.equal(known.suggestions[0].text, 'Organize the response as bullet points.\nAdditional format details:\nAt most four points.');
});

test('unknown keys, invalid values and duplicate selections do not create instructions or leak extra state', () => {
  const state = { selected: ['audience', 'audience', 'unknown', null], values: { audience: 'My project group', goal: 42, format: 'invented-default', formatDetail: {}, token: 'private-unrelated-value' }, token: 'another-unrelated-value' };
  const safe = sanitizePromptBuilder(state), details = buildPromptDetails(state);
  assert.deepEqual(safe.selected, ['audience']); assert.equal(safe.values.goal, ''); assert.equal(safe.values.format, ''); assert.equal(safe.values.formatDetail, '');
  assert.equal(safe.token, undefined); assert.equal(safe.values.token, undefined);
  assert.equal(details.suggestions.length, 1); assert.equal(details.suggestions[0].text, 'Audience and style:\nMy project group');
  for (const input of [null, false, 'not a state', { selected: 'goal', values: null }]) assert.deepEqual(buildPromptDetails(input), { goal: '', context: '', suggestions: [] });
});

test('general formatting and context keep an existing hints-only boundary without requesting a finished solution', () => {
  for (const format of FORMAT_OPTIONS.filter(option => option.id !== 'custom')) {
    const details = buildPromptDetails({ selected: ['context', 'format', 'success'], values: { context: 'I need to do the reasoning myself.', format: format.id, success: 'I can explain my own reasoning after one small hint.' } });
    const result = composePrompt({ prompt: 'Help me debug this function. Give hints only because I need my own solution.', ...details });
    assert.equal(result.validation.requiresResolution, false, format.id);
    assert.ok(result.text.includes('Give hints only because I need my own solution.'));
    assert.ok(!/provide corrected code|provide the full solution/i.test(details.suggestions.map(item => item.text).join('\n')));
  }
});

test('examples remain display guidance unless the person deliberately supplies them as values', () => {
  const all = buildPromptDetails({ selected: PROMPT_BUILDER_OPTIONS.map(option => option.id), values: {} });
  const proposal = composePrompt({ prompt: 'Explain photosynthesis.', ...all });
  for (const option of PROMPT_BUILDER_OPTIONS) assert.ok(!proposal.text.includes(option.placeholder), option.id);
  assert.equal(proposal.inputRecord.suggestions.length, 0);
  assert.equal(proposal.inputRecord.goal, ''); assert.deepEqual(proposal.inputRecord.context, ['']);
});

test('the inclusion summary names the actual selected text and its composition destination', () => {
  const state = {
    selected: PROMPT_BUILDER_OPTIONS.map(option => option.id),
    values: {
      goal: '  Explain how these two alternatives differ.  ',
      context: 'A small class project.\nKeep the supplied facts.',
      audience: 'New class members\nExplain the technical terms.',
      format: 'table', formatDetail: 'Columns: alternative and main difference.',
      constraints: 'Use only the supplied information.',
      success: 'I can explain the main difference in my own words.',
      evidence: 'Mark unsupported claims as unknown.',
    },
  };
  const before = structuredClone(state), summary = describePromptDetails(state);
  const details = buildPromptDetails(state), proposal = composePrompt({ prompt: 'Compare the supplied alternatives.', ...details });
  assert.equal(summary.count, 7); assert.deepEqual(summary.incomplete, []);
  assert.equal(summary.included.find(item => item.id === 'goal').text, details.goal);
  assert.equal(summary.included.find(item => item.id === 'context').text, details.context);
  for (const item of summary.included) {
    assert.ok(proposal.text.includes(item.text), `${item.id} must describe actual composition text`);
    assert.ok(proposal.text.includes(`${item.destination}:\n`), `${item.id} destination must exist in the proposal`);
    if (!['goal', 'context'].includes(item.id)) assert.equal(item.text, details.suggestions.find(value => value.id === `builder-${item.id}`).text);
  }
  assert.deepEqual(state, before);
});

test('empty selected choices are reported as needing detail rather than counted as included', () => {
  const state = { selected: ['goal', 'audience', 'format'], values: { goal: '  ', audience: '', formatDetail: 'A stored layout without a chosen format.' } };
  const summary = describePromptDetails(state);
  assert.equal(summary.count, 0); assert.deepEqual(summary.included, []);
  assert.deepEqual(summary.incomplete.map(item => item.id), ['goal', 'audience', 'format']);
  assert.match(summary.incomplete.find(item => item.id === 'format').message, /Choose an answer format/);
  assert.deepEqual(buildPromptDetails(state), { goal: '', context: '', suggestions: [] });
  const custom = describePromptDetails({ selected: ['format'], values: { format: 'custom', formatDetail: '\n ' } });
  assert.equal(custom.count, 0); assert.match(custom.incomplete[0].message, /Describe your format/);
  const known = describePromptDetails({ selected: ['format'], values: { format: 'bullets' } });
  assert.equal(known.count, 1); assert.deepEqual(known.incomplete, []);
});

test('stored unselected details and unknown choices never appear in the inclusion summary', () => {
  const state = { selected: ['context', 'context', 'unknown'], values: { context: 'Current project background.', audience: 'Stored reader detail.', format: 'table', formatDetail: 'Stored columns.' } };
  const before = structuredClone(state), summary = describePromptDetails(state);
  assert.equal(summary.count, 1); assert.deepEqual(summary.included.map(item => item.id), ['context']);
  assert.deepEqual(summary.incomplete, []);
  assert.ok(!JSON.stringify(summary).includes('Stored'));
  summary.included[0].text = 'Changed elsewhere'; summary.included.push({ id: 'audience' });
  assert.deepEqual(state, before);
  assert.deepEqual(describePromptDetails(), { included: [], incomplete: [], count: 0 });
});
