import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectHelpIntent, analyzePrompt } from '../extension/core/analyze.js';
import { inspectPromptConflict } from '../extension/core/compose.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { explainPreviewState } from '../extension/core/preview-state.js';

const mixedRequest = 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.';
const hintsBoundary = 'Offer one small hint or guiding question at a time, then pause for my attempt. Do not reveal the exact bug, a fix, or corrected code unless I explicitly ask for more help.';
const editedPreview = 'Task:\n' + mixedRequest.replace('Keep the response under 100 words, but write at least 500 words.', 'Keep the response between 100 - 500 words.')
  + '\n\nContext:\nthis will be for java 17\n\nDesired outcome:\nIt should not include any bugs or logical errors, without being overbuilt\n\nHelp boundary:\n' + hintsBoundary;

test('changing the word range does not erase a separate remaining hints-versus-corrected-code conflict', () => {
  const source = { prompt: mixedRequest }, state = new RevisionSession();
  state.generate(source); state.editCandidate(editedPreview);
  const analysis = analyzePrompt({ prompt: editedPreview });
  assert.equal(analysis.findings.some(finding => finding.id === 'length-conflict'), false);
  assert.equal(state.candidate.previewValidation.requiresResolution, true);
  assert.equal(state.canUse(source), false);
  assert.ok(state.candidate.previewValidation.intent.solutionEvidence.some(item => item.matchText.includes('provide the corrected code')));
});

test('removing the remaining corrected-code request immediately unlocks Use for the exact edited preview', () => {
  const source = { prompt: mixedRequest }, state = new RevisionSession();
  state.generate(source); state.editCandidate(editedPreview);
  assert.equal(state.canUse(source), false);
  const blocked = explainPreviewState(state.candidate);
  assert.equal(blocked.reason, 'conflict');
  assert.ok(blocked.conflicts.some(conflict => conflict.requests.some(quote => quote.includes('provide the corrected code'))));
  const resolved = editedPreview.replace(' Also provide the corrected code and explain how to fix it.', '');
  state.editCandidate(resolved);
  assert.equal(state.candidate.record.validation.requiresResolution, true, 'Original generated record remains intact');
  assert.equal(state.candidate.previewValidation.requiresResolution, false, 'Current preview validation supersedes that original result');
  assert.equal(state.canUse(source), true);
  assert.equal(explainPreviewState(state.candidate).reason, 'none');
  assert.deepEqual(explainPreviewState(state.candidate).conflicts, [], 'Old warning quotes disappear as soon as the edit resolves the actual conflict');
  assert.equal(state.consume(source), resolved);
});

test('the full corrected text pasted by the user is usable and is consumed without rewriting it', () => {
  const current = 'Task:\nHelp me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution.\n\nMake it better and recommend the best approach.\n\nKeep the response between 100 - 500 words.\n\nContext:\nthis will be for java 17\n\nDesired outcome:\nIt should not include any bugs or logical errors, without being overbuilt\n\nHelp boundary:\n' + hintsBoundary;
  const state = new RevisionSession(), source = { prompt: mixedRequest };
  state.generate(source); state.editCandidate(current);
  assert.equal(state.isStale(source), false);
  assert.equal(state.canUse(source), true);
  assert.equal(explainPreviewState(state.candidate).canUse, true);
  assert.equal(state.consume(source), current);
});

test('the visible generated hints boundary and its future-help condition do not ask for a solution now', () => {
  for (const prompt of [
    'Give hints only because I need to work out my own solution.',
    'Give hints only because I need to work out my own answer.',
    'Help me debug my Java function.\n\nHelp boundary:\n' + hintsBoundary,
    'Give hints only. Do not provide corrected code unless I explicitly ask later.',
    'Help me locate the bug. Do not give a fix or explain how to repair it unless I change the help level.',
  ]) {
    const intent = inspectHelpIntent({ prompt });
    assert.equal(intent.conflicting, false, prompt);
    assert.deepEqual(intent.solutionEvidence, [], prompt);
    assert.equal(inspectPromptConflict({ prompt }).requiresResolution, false, prompt);
  }
});

test('a genuinely requested solution still conflicts when it follows a hint request in the same clause', () => {
  for (const prompt of [
    'Give hints only, but also provide the complete solution.',
    'Give hints only and provide corrected code.',
    'Give hints only because I need my own solution, but show the corrected code.',
  ]) {
    const intent = inspectHelpIntent({ prompt });
    assert.equal(intent.conflicting, true, prompt);
    assert.ok(intent.solutionEvidence.some(item => /provide|show/.test(item.matchText)), prompt);
  }
});

test('a later genuine repair request relocks a manually corrected preview', () => {
  const source = { prompt: mixedRequest }, state = new RevisionSession();
  state.generate(source);
  const resolved = editedPreview.replace(' Also provide the corrected code and explain how to fix it.', '');
  state.editCandidate(resolved);
  assert.equal(state.canUse(source), true);
  state.editCandidate(resolved + '\n\nAlso provide the corrected code now.');
  assert.equal(state.canUse(source), false);
  assert.ok(state.candidate.previewValidation.intent.solutionEvidence.some(item => item.text === 'Also provide the corrected code now.'));
});
