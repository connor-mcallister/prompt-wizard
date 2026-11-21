import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { review } from '../extension/core/review.js';
import { suggestExtraRefinements, responseReviewGuidance } from '../extension/core/addons.js';
import { composePrompt } from '../extension/core/compose.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const extras = prompt => review({ prompt }, snapshot).suggestions.filter(item => item.kind === 'extra_refinement');

test('extra refinements are relevant to the task rather than a universal coding list', () => {
  for (const [prompt, included, excluded] of [
    ['Debug this Java function.', 'extra-reproduce', 'extra-voice'],
    ['Revise my essay for a school audience.', 'extra-voice', 'extra-reproduce'],
    ['Research community gardens.', 'extra-source-trace', 'extra-contract'],
    ['Compare two laptops.', 'extra-tradeoffs', 'extra-translation-terms'],
    ['Brainstorm ideas for a class project.', 'extra-idea-check', 'extra-data-validation'],
    ['Plan a workshop.', 'extra-milestones', 'extra-contract'],
    ['Translate this contract into French.', 'extra-translation-terms', 'extra-reproduce'],
    ['Analyze this CSV dataset.', 'extra-data-assumptions', 'extra-voice'],
  ]) {
    const options = extras(prompt);
    assert.ok(options.some(item => item.id === included), prompt);
    assert.ok(options.every(item => item.id !== excluded), prompt);
    assert.ok(options.length <= 8);
  }
});

test('vague help focuses on the task question before offering optional instruction blocks', () => {
  assert.deepEqual(extras('help'), []);
});

test('only selected additions enter the full proposal and their edited wording is kept exactly once', () => {
  const prompt = 'Compare two laptops based on portability.', options = extras(prompt);
  const edited = { ...options.find(item => item.id === 'extra-tradeoffs'), text: 'Compare only the supplied battery and weight figures. Keep unknown values unknown.' };
  const proposal = composePrompt({ prompt, suggestions: [{ ...edited, selected: true }, { ...options.find(item => item.id === 'extra-example'), selected: false }] });
  assert.equal(proposal.text.split(edited.text).length - 1, 1);
  assert.ok(!proposal.text.includes(options.find(item => item.id === 'extra-example').text));
  assert.ok(!composePrompt({ prompt }).text.includes(edited.text), 'An offer is not an accepted instruction');
});

test('learning-safe additions preserve hints and diagnosis boundaries instead of asking for finished solutions', () => {
  for (const [prompt, level] of [
    ['Help me debug this Java function. Give hints only because I want my own solution.', 'hints_only'],
    ['Help me debug this Java function. Find the problem only. Do not explain how to fix it.', 'diagnosis_only'],
  ]) {
    const analysis = review({ prompt }, snapshot).analysis;
    assert.equal(analysis.learningIntent.helpMode, level);
    for (const item of suggestExtraRefinements(analysis)) {
      const proposal = composePrompt({ prompt, suggestions: [item] });
      assert.equal(proposal.validation.requiresResolution, false, item.id);
      assert.ok(!/provide the corrected code|return the full solution/i.test(item.text));
    }
  }
});

test('preferences are respected, offered instructions do not invent facts, and source references stay exact', () => {
  const analysis = review({ prompt: 'Research community gardens.' }, snapshot).analysis;
  const before = structuredClone(analysis);
  const options = suggestExtraRefinements(analysis, { offerAssumptions: false });
  assert.ok(!options.some(item => ['extra-assumptions', 'extra-source-balance'].includes(item.id)));
  for (const item of options) {
    assert.equal(item.testStatus, 'not_tested');
    assert.equal(item.selected, undefined);
    for (const ref of item.criterionRefs) {
      const original = snapshot.criteria.find(criterion => criterion.id === ref.id);
      assert.equal(ref.label, original.label); assert.deepEqual(ref.locator, original.locator);
    }
  }
  assert.deepEqual(analysis, before);
});

test('an instruction already present in supplied text is not offered as a duplicate', () => {
  const analysis = review({ prompt: 'Compare two laptops.' }, snapshot).analysis;
  const first = suggestExtraRefinements(analysis)[0];
  const supplied = { ...analysis, input: { ...analysis.input, prompt: `${analysis.input.prompt}\n\n${first.text}` } };
  assert.ok(suggestExtraRefinements(supplied).every(item => item.id !== first.id));
});

test('model guidance gives task-specific response checks without inventing model scores or observations', () => {
  const result = review({ prompt: 'Research community gardens.' }, snapshot);
  const ranking = structuredClone(result.ranking), guide = responseReviewGuidance(result.analysis);
  assert.match(guide.items.join(' '), /sources and dates/);
  assert.match(guide.paragraphs[0], /not observed model ratings/);
  assert.equal(guide.score, undefined);
  assert.deepEqual(result.ranking, ranking);
  assert.equal(responseReviewGuidance({ taskDepth: { profiles: [] } }), null);
});

test('optional extras for non-coding learning tasks keep feedback bounded too', () => {
  for (const request of ['Write a Python function.', 'Research community gardens.', 'Brainstorm ideas for a class project.', 'Plan a workshop.', 'Translate this announcement into French.']) {
    const prompt = `${request} Give hints only because I need to develop my own answer.`;
    for (const option of extras(prompt)) {
      assert.match(option.text, /ask|guid|feedback|point out|review|stop/i, `${request}: ${option.id}`);
      assert.equal(composePrompt({ prompt, suggestions: [option] }).validation.requiresResolution, false, `${request}: ${option.id}`);
    }
  }
});
