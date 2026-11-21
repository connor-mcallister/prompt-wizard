import test from 'node:test';
import assert from 'node:assert/strict';
import { proposeConflictEdit } from '../extension/core/conflict-guidance.js';
import { analyzePrompt } from '../extension/core/analyze.js';

const mixed = 'Task:\nHelp me debug this function for my school project.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nKeep every method name unchanged.\n\nHelp boundary:\nOffer one small hint or guiding question at a time, then pause for my attempt. Do not reveal the exact bug, a fix, or corrected code unless I explicitly ask for more help.';
const hasConflict = (text, kind = 'help-boundary-conflict') => analyzePrompt({ prompt: text }).findings.some(finding => finding.id === kind);

test('the reported preview gets a reviewable narrow change while its own-work rationale and unrelated constraint remain', () => {
  const result = proposeConflictEdit({ text: mixed, choice: 'hints_only' });
  assert.equal(result.supported, true);
  assert.equal(result.changes.length, 1);
  assert.equal(result.changes[0].before, 'Also provide the corrected code and explain how to fix it.');
  assert.equal(result.changes[0].after, '');
  assert.ok(result.text.includes('Give hints only because I need to work out my own solution.'));
  assert.ok(result.text.includes('Keep every method name unchanged.'));
  assert.equal(hasConflict(result.text), false);
  assert.equal(hasConflict(result.text + '\nAlso provide the corrected code now.'), true);
  assert.equal(hasConflict(mixed), true, 'The source string remains the original conflicting draft');
});

test('a diagnosis-only preview can remove a standalone fix request without revealing or removing the task', () => {
  const text = 'Find the problem only. Do not provide corrected code.\nAlso provide the corrected code now.\nPreserve the supplied function.';
  const result = proposeConflictEdit({ text, choice: 'diagnosis_only' });
  assert.equal(result.supported, true);
  assert.ok(result.text.includes('Find the problem only. Do not provide corrected code.'));
  assert.ok(result.text.includes('Preserve the supplied function.'));
  assert.equal(hasConflict(result.text), false);
});

test('code, quoted and labeled material never become removable instructions', () => {
  const text = mixed + '\n\n```javascript\nconst sample = "Also provide the corrected code now.";\n```\n\n> Provide the full solution.\n\n"Give hints only."\n\nSource:\nAlso provide the corrected code now.';
  const result = proposeConflictEdit({ text, choice: 'hints_only' });
  assert.equal(result.supported, true);
  for (const protectedText of ['const sample = "Also provide the corrected code now.";', '> Provide the full solution.', '"Give hints only."', 'Source:\nAlso provide the corrected code now.']) assert.ok(result.text.includes(protectedText), protectedText);
  assert.equal(result.changes.length, 1);
});

test('combined or custom directives stay wholly unchanged when a safe complete repair is unavailable', () => {
  for (const text of [
    'Give hints only. Also provide the corrected code and keep every comment unchanged.',
    'Give hints only. Also provide the corrected code now. Explain a repair strategy for this function using a patch.',
    'Give hints only because I need my own solution, but provide the corrected code now.',
  ]) {
    assert.equal(hasConflict(text), true, text);
    const result = proposeConflictEdit({ text, choice: 'hints_only' });
    assert.equal(result.supported, false, text);
    assert.equal(result.text, text);
    assert.deepEqual(result.changes, [], 'A failed repair must not leak a partial deletion');
  }
});

test('full help removes only standalone simple restrictions and keeps complex personal boundaries manual', () => {
  const simple = 'Explain this function. Give hints only. Do not provide corrected code. Provide the full solution.';
  const result = proposeConflictEdit({ text: simple, choice: 'full_solution' });
  assert.equal(result.supported, true);
  assert.ok(result.text.includes('Explain this function.'));
  assert.ok(result.text.includes('Provide the full solution.'));
  assert.equal(hasConflict(result.text), false);
  const personal = 'Give hints only because I need to work out my own solution. Provide the full solution.';
  const untouched = proposeConflictEdit({ text: personal, choice: 'full_solution' });
  assert.equal(untouched.supported, false); assert.equal(untouched.text, personal);
});

test('invalid choices, an unprepared help boundary and absent conflicts make no change', () => {
  for (const choice of ['', 'auto', null, {}, 'full']) {
    const result = proposeConflictEdit({ text: mixed, choice });
    assert.equal(result.supported, false); assert.equal(result.text, mixed);
  }
  const diagnosis = 'Find the problem only. Also provide the corrected code now.';
  assert.equal(proposeConflictEdit({ text: diagnosis, choice: 'hints_only' }).text, diagnosis);
  const clear = 'Give hints only because I need my own solution.';
  assert.equal(proposeConflictEdit({ text: clear, choice: 'hints_only' }).supported, false);
  assert.equal(proposeConflictEdit({ text: mixed, choice: 'hints_only', kind: 'unknown' }).text, mixed);
});

test('a chosen length replaces only standalone length instructions and leaves independent help conflicts visible', () => {
  const text = mixed + '\n\nKeep the response under 100 words, but write at least 500 words.\nUse bullet points.';
  const result = proposeConflictEdit({ text, kind: 'length-conflict', choice: { maxWords: 200 } });
  assert.equal(result.supported, true);
  assert.ok(result.text.includes('Keep the response to at most 200 words.'));
  assert.ok(result.text.includes('Use bullet points.'));
  assert.equal(hasConflict(result.text, 'length-conflict'), false);
  assert.equal(hasConflict(result.text), true);
  assert.match(result.message, /Other flagged points may remain/);
});

test('length edits reject invalid numbers and combined requirements without dropping any text', () => {
  const text = 'Write at least 500 words and preserve my exact headings. Keep the response under 100 words.';
  for (const choice of [{ maxWords: 200 }, { maxWords: 0 }, { maxWords: -1 }, { maxWords: 1.5 }, { maxWords: '200' }, {}]) {
    const result = proposeConflictEdit({ text, kind: 'length-conflict', choice });
    assert.equal(result.supported, false); assert.equal(result.text, text); assert.deepEqual(result.changes, []);
  }
});
