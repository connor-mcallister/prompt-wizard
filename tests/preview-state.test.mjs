import test from 'node:test';
import assert from 'node:assert/strict';
import { explainPreviewState } from '../extension/core/preview-state.js';

const restriction = 'Give hints only because I need to work out my own solution.';
const request = 'Also provide the corrected code and explain how to fix it.';
const preview = `Help me debug this function.\n\n${restriction} ${request}\n\nKeep the response between 100 and 500 words.`;
const conflict = {
  id: 'help-boundary-conflict', title: 'The prompt requests both limited help and a fix',
  restrictionEvidence: [{ text: restriction, matchText: 'hints only' }],
  solutionEvidence: [{ text: request, matchText: 'provide the corrected code' }],
};
const blocked = () => ({ text: preview, record: { text: preview, validation: { requiresResolution: true, requiresClarification: false, conflicts: [conflict], intent: { helpMode: 'hints_only' } } } });

test('a genuine remaining conflict quotes both current instructions and explains the next edit', () => {
  const candidate = blocked(), before = structuredClone(candidate);
  const result = explainPreviewState(candidate);
  assert.equal(result.canUse, false); assert.equal(result.reason, 'conflict');
  assert.match(result.summary, /current preview.*hints.*full answer or fix/);
  assert.deepEqual(result.conflicts, [{ title: conflict.title, restrictions: [restriction], requests: [request] }]);
  assert.deepEqual(candidate, before, 'Presentation must not alter a proposal or its validation');
});

test('a current successful edit replaces the original block and clears its obsolete quotes', () => {
  const candidate = blocked();
  candidate.text = `Help me debug this function. ${restriction} Keep the response between 100 and 500 words.`;
  candidate.previewValidation = { requiresResolution: false, requiresClarification: false, conflicts: [] };
  const result = explainPreviewState(candidate);
  assert.equal(result.canUse, true); assert.equal(result.reason, 'none');
  assert.equal(result.summary, 'Your edited preview is ready to use or copy.');
  assert.deepEqual(result.conflicts, []);
});

test('empty and stale previews explain their actual recovery before showing outdated conflicts', () => {
  assert.equal(explainPreviewState(null).reason, 'empty');
  const empty = explainPreviewState({ ...blocked(), text: '  \n' }, { stale: true });
  assert.equal(empty.reason, 'empty'); assert.deepEqual(empty.conflicts, []);
  const stale = explainPreviewState(blocked(), { stale: true });
  assert.equal(stale.reason, 'stale'); assert.equal(stale.canUse, false);
  assert.match(stale.summary, /draft or answers changed/); assert.deepEqual(stale.conflicts, []);
});

test('clarification takes priority over conflict wording without inventing a replacement task', () => {
  const candidate = blocked();
  candidate.previewValidation = { requiresClarification: true, requiresResolution: true, clarificationMessage: 'Name the task and its subject.' };
  const result = explainPreviewState(candidate);
  assert.equal(result.reason, 'clarification'); assert.equal(result.canUse, false);
  assert.equal(result.summary, 'Name the task and its subject.'); assert.deepEqual(result.conflicts, []);
});

test('quotes are deduplicated and an original-source excerpt absent from the preview is not displayed', () => {
  const candidate = blocked();
  candidate.previewValidation = { requiresResolution: true, conflicts: [{
    ...conflict, restrictionEvidence: [conflict.restrictionEvidence[0], conflict.restrictionEvidence[0]],
    solutionEvidence: [{ text: 'This instruction only existed in the earlier source.' }, { text: 'A larger source span is absent', matchText: 'provide the corrected code' }],
  }] };
  const result = explainPreviewState(candidate);
  assert.deepEqual(result.conflicts[0].restrictions, [restriction]);
  assert.deepEqual(result.conflicts[0].requests, ['provide the corrected code']);
  assert.ok(!JSON.stringify(result).includes('only existed in the earlier source'));
});

test('redacted evidence remains redacted even if matchText contains an original value', () => {
  const candidate = blocked();
  const privateValue = 'fictional-sensitive-value';
  candidate.text += `\n${privateValue}`;
  candidate.previewValidation = { requiresResolution: true, conflicts: [{ ...conflict, solutionEvidence: [{ text: 'Credential: [REDACTED]', matchText: privateValue, redacted: true }] }] };
  const result = explainPreviewState(candidate);
  assert.deepEqual(result.conflicts[0].requests, ['Credential: [REDACTED]']);
  assert.ok(!JSON.stringify(result).includes(privateValue));
});

test('legacy combined evidence is not guessed into separate restrictions and requests', () => {
  const candidate = blocked();
  candidate.previewValidation = { requiresResolution: true, conflicts: [{ id: conflict.id, title: conflict.title, evidence: [{ text: restriction }, { text: request }] }] };
  const result = explainPreviewState(candidate);
  assert.deepEqual(result.conflicts[0].restrictions, []); assert.deepEqual(result.conflicts[0].requests, []);
  assert.equal(result.canUse, false);
});
