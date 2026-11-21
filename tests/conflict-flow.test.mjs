import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { composePrompt } from '../extension/core/compose.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { analyzePrompt } from '../extension/core/analyze.js';
import { proposeConflictEdit } from '../extension/core/conflict-guidance.js';

const wizardSource = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const example = 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.';
const copy = value => structuredClone(value);
const hasHelpConflict = text => analyzePrompt({ prompt: text }, snapshot).findings.some(item => item.id === 'help-boundary-conflict');

function controller(source, { from = 'draft', kind = 'help-boundary-conflict', manualPreview = '' } = {}) {
  const definition = wizardSource.match(/^function resolveProblem\([^]*?^}/m)?.[0];
  assert.ok(definition, 'The real conflict-resolution controller must remain testable');
  const fields = new Map();
  const field = id => {
    if (!fields.has(id)) fields.set(id, { value: '', textContent: '', open: id === 'problem-dialog', closed: 0, close() { this.open = false; this.closed++; } });
    return fields.get(id);
  };
  field('prompt').value = source;
  field('help-level').value = 'unspecified';
  const extraInput = { goal: '', context: '', suggestions: [] };
  const session = new RevisionSession();
  let captures = 0, generates = 0;
  const statuses = [], routes = [], history = [];
  const compositionInput = () => ({ prompt: field('prompt').value, ...copy(extraInput), resolution: { helpLevel: field('help-level').value } });
  const captureWorkspace = () => {
    captures++;
    return { prompt: field('prompt').value, helpLevel: field('help-level').value, extraInput: copy(extraInput), revision: session.capture() };
  };
  if (from === 'preview') {
    session.generate(compositionInput());
    if (manualPreview) session.editCandidate(session.candidate.text + '\n\n' + manualPreview);
  }
  const activeText = from === 'preview' ? session.candidate.text : source;
  const finding = analyzePrompt({ prompt: activeText }, snapshot).findings.find(item => item.id === kind);
  assert.ok(finding, `The fixture must demonstrate a real ${kind}`);
  const context = vm.createContext({
    $: field, activeProblem: { source: from, finding }, snapshot,
    composePrompt, analyzePrompt, proposeConflictEdit, revisionSession: session,
    compositionInput, captureWorkspace, history, returnProblemFocus: true,
    generateRevision() {
      generates++;
      // Match the real Build boundary: capture after controls change, generate
      // a separate candidate, and retain that snapshot for wizard Undo.
      const beforeBuild = captureWorkspace();
      const candidate = session.generate(compositionInput());
      history.push(beforeBuild);
      return candidate;
    },
    rememberWizardChange: state => history.push(copy(state)),
    showCandidate() {},
    status: (message, warning = false) => statuses.push({ message, warning }),
    goTo: (...args) => routes.push(args),
  });
  vm.runInContext(definition, context);
  return { context, field, session, history, statuses, routes, compositionInput, extraInput,
    counts: () => ({ captures, generates }) };
}

test('a source conflict choice builds a separate corrected preview and Undo retains the state before that choice', () => {
  const flow = controller(example);
  const earlierHistory = { earlier: 'An unrelated prior wizard change' };
  flow.history.push(earlierHistory);
  flow.extraInput.context = 'Use JavaScript and preserve all method names.';
  const before = { prompt: example, helpLevel: 'unspecified', extraInput: copy(flow.extraInput), revision: flow.session.capture() };
  flow.context.resolveProblem('hints_only');
  assert.equal(flow.field('prompt').value, example, 'The source editor must not be rewritten by a guided choice');
  assert.equal(flow.field('help-level').value, 'hints_only');
  assert.equal(flow.counts().generates, 1);
  assert.equal(flow.history.length, 2);
  assert.equal(flow.history[0], earlierHistory);
  assert.deepEqual(flow.history.at(-1), before, 'Undo restores the control value before selecting the help level, not merely before Build');
  const text = flow.session.candidate.text;
  assert.ok(text.includes('Give hints only because I need to work out my own solution.'));
  assert.ok(text.includes('Use JavaScript and preserve all method names.'));
  assert.ok(!text.includes('Also provide the corrected code and explain how to fix it.'));
  assert.equal(hasHelpConflict(text), false);
  assert.equal(flow.session.isStale(flow.compositionInput()), false);
  assert.ok(flow.session.candidate.record.changes.some(item => item.purpose === 'Preview your conflict choice'));
  assert.ok(flow.statuses.at(-1).message.includes('editable preview'));
  assert.deepEqual(flow.routes.at(-1), ['revision-preview', 'revision-heading']);
  assert.equal(flow.field('problem-dialog').open, false);
});

test('a current-preview repair preserves manual wording and source signature without changing source help controls', () => {
  const manual = 'Keep the exact phrase “garden rehearsal” in my response.';
  const flow = controller(example, { from: 'preview', manualPreview: manual });
  const oldText = flow.session.candidate.text, signature = flow.session.candidate.sourceSignature;
  const oldRecord = copy(flow.session.candidate.record);
  flow.context.resolveProblem('hints_only');
  const candidate = flow.session.candidate;
  assert.equal(flow.counts().generates, 0, 'Editing the current preview must not regenerate from the source and lose manual changes');
  assert.equal(flow.field('prompt').value, example);
  assert.equal(flow.field('help-level').value, 'unspecified', 'A preview choice must not make its source signature stale');
  assert.equal(candidate.sourceSignature, signature);
  assert.equal(flow.session.isStale(flow.compositionInput()), false);
  assert.ok(candidate.text.includes(manual));
  assert.equal(hasHelpConflict(candidate.text), false);
  assert.equal(candidate.record.sourcePrompt, oldRecord.sourcePrompt);
  assert.equal(candidate.record.text, oldRecord.text, 'The generation record stays historical while current text is edited');
  assert.equal(flow.history.length, 1);
  assert.equal(flow.history[0].revision.candidate.text, oldText);
  assert.equal(flow.history[0].helpLevel, 'unspecified');
  assert.equal(flow.session.canUse(flow.compositionInput()), true);
});

test('unsupported custom preview instructions keep all current text and history intact with a manual recovery message', () => {
  const source = 'Help me debug this function. Give hints only because I need my own solution. Explain a repair strategy for this function using a patch. Keep every comment unchanged.';
  const flow = controller(source, { from: 'preview', manualPreview: 'Keep my separate manual note.' });
  const before = flow.session.capture();
  flow.context.resolveProblem('hints_only');
  assert.deepEqual(flow.session.capture(), before);
  assert.equal(flow.history.length, 0);
  assert.equal(flow.field('help-level').value, 'unspecified');
  assert.equal(flow.field('problem-dialog').open, true, 'The recovery message stays in the current panel');
  assert.match(flow.field('problem-state').textContent, /manually|manual edit/i);
  assert.deepEqual(flow.routes, []);
  assert.equal(flow.counts().generates, 0);
});

test('a stale preview refuses guided edits before changing content, controls or wizard history', () => {
  const flow = controller(example, { from: 'preview', manualPreview: 'Retain this manually added sentence.' });
  flow.extraInput.goal = 'A different goal entered after this preview was built.';
  assert.equal(flow.session.isStale(flow.compositionInput()), true);
  const before = flow.session.capture(), inputBefore = copy(flow.compositionInput());
  flow.context.resolveProblem('hints_only');
  assert.deepEqual(flow.session.capture(), before);
  assert.deepEqual(flow.compositionInput(), inputBefore);
  assert.deepEqual(flow.history, []);
  assert.deepEqual(flow.counts(), { captures: 0, generates: 0 });
  assert.match(flow.field('problem-state').textContent, /inputs changed.*build the preview again/i);
  assert.equal(flow.field('problem-dialog').open, true);
});

test('a source word-limit choice keeps the help level unchanged and does not claim independent conflicts are resolved', () => {
  const flow = controller(example, { kind: 'length-conflict' });
  flow.context.resolveProblem({ maxWords: 200 });
  assert.equal(flow.field('prompt').value, example);
  assert.equal(flow.field('help-level').value, 'unspecified');
  assert.ok(flow.session.candidate.text.includes('Keep the response to at most 200 words.'));
  const findings = analyzePrompt({ prompt: flow.session.candidate.text }, snapshot).findings;
  assert.ok(!findings.some(item => item.id === 'length-conflict'));
  assert.ok(findings.some(item => item.id === 'help-boundary-conflict'));
  assert.equal(flow.session.canUse(flow.compositionInput()), false);
  assert.equal(flow.history[0].helpLevel, 'unspecified');
});
