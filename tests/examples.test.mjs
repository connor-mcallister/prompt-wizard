import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXAMPLE_GROUPS } from '../extension/core/examples.js';
import { analyzePrompt } from '../extension/core/analyze.js';
import { review } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const examples = EXAMPLE_GROUPS.flatMap(group => group.examples);
const byId = id => examples.find(example => example.id === id);
const inspect = id => analyzePrompt({ prompt: byId(id).prompt }, snapshot);

test('major categories and example menus stay bounded, distinct and self-contained', () => {
  assert.deepEqual(EXAMPLE_GROUPS.map(group => group.label), ['Code', 'Writing & summaries', 'Prompts', 'Reasoning & data', 'Research', 'Design', 'Everyday planning']);
  assert.ok(EXAMPLE_GROUPS.length <= 7);
  assert.equal(new Set(EXAMPLE_GROUPS.map(group => group.id)).size, EXAMPLE_GROUPS.length);
  assert.equal(new Set(examples.map(example => example.id)).size, examples.length);
  for (const group of EXAMPLE_GROUPS) {
    assert.ok(group.examples.length >= 1 && group.examples.length <= 3);
    for (const example of group.examples) {
      for (const key of ['id', 'title', 'prompt', 'feature', 'whatToTry', 'whatToNotice']) assert.ok(typeof example[key] === 'string' && example[key].trim());
      assert.ok(example.feature.length <= 80 && example.whatToTry.length <= 190 && example.whatToNotice.length <= 230, example.id);
      assert.ok(!/validated|guaranteed|official grade|will improve your/i.test(example.whatToTry));
    }
  }
});

test('the first Code example focuses on choosing a help boundary without unrelated missing-code or length issues', () => {
  assert.equal(EXAMPLE_GROUPS[0].examples[0].id, 'code-help-boundary');
  const example = byId('code-help-boundary'), analysis = inspect(example.id);
  assert.ok(analysis.findings.some(finding => finding.id === 'help-boundary-conflict'));
  assert.ok(!analysis.findings.some(finding => ['length-conflict', 'debug-behavior', 'debug-reproduction', 'domain-context', 'task-material'].includes(finding.id)));
  assert.ok(example.prompt.includes('```javascript\nfunction total(items)'));
  assert.equal(EXAMPLE_GROUPS[0].examples[2].id, 'code-conflicting-help', 'Combined practice stays available after focused cases');
});

test('focused practice cases exercise their advertised individual refinement without changing the rule engine', () => {
  for (const [id, findingId] of [['writing-revision', 'outcome-clarity'], ['reasoning-comparison', 'outcome-clarity'],
    ['data-small-csv', 'data-quality'], ['research-broad', 'research-scope'], ['design-open', 'design-access'], ['planning-open', 'plan-resources']]) {
    assert.deepEqual(inspect(id).findings.map(finding => finding.id), [findingId], id);
  }
  assert.deepEqual(inspect('design-user-flow').findings, [], 'An already specific request remains a valid low-intervention example');
});

test('the existing school-project draft is preserved exactly and still demonstrates genuine independent conflicts', () => {
  const original = 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.';
  assert.equal(byId('code-conflicting-help').prompt, original);
  const analysis = inspect('code-conflicting-help');
  assert.ok(analysis.findings.some(finding => finding.id === 'help-boundary-conflict'));
  assert.ok(analysis.findings.some(finding => finding.id === 'length-conflict'));
  assert.ok(!original.includes('function total'), 'The original deliberately missing code is not invented by the example library');
});

test('the hints-only code example supplies actual material without manufacturing a solution conflict', () => {
  const example = byId('code-hints-only'), analysis = inspect(example.id);
  assert.equal(analysis.learningIntent.helpMode, 'hints_only');
  assert.equal(analysis.learningIntent.conflicting, false);
  assert.ok(!analysis.findings.some(finding => finding.id === 'help-boundary-conflict'));
  assert.notEqual(analysis.readiness.status, 'clarify');
  assert.ok(composePrompt({ prompt: example.prompt }).text.includes('for (let i = 0; i <= items.length; i++) sum += items[i];'));
});

test('prompt examples distinguish missing purpose from an expressed prompt-writing goal', () => {
  const vague = review({ prompt: byId('prompt-missing-purpose').prompt }, snapshot);
  const clear = review({ prompt: byId('prompt-clear-purpose').prompt }, snapshot);
  assert.equal(vague.interpretation.taskId, 'prompt_drafting');
  assert.ok(vague.questions.some(question => question.id === 'prompt-purpose'));
  assert.equal(clear.interpretation.taskId, 'prompt_drafting');
  assert.ok(!clear.questions.some(question => question.id === 'prompt-purpose'));
  assert.equal(clear.interpretation.metric, null);
});

test('the summary source does not turn its quoted activity into a research or debugging request', () => {
  const analysis = inspect('writing-summary');
  assert.ok(!analysis.taskDepth.profiles.some(profile => ['research', 'debugging'].includes(profile.id)));
  assert.notEqual(analysis.readiness.status, 'clarify');
  assert.ok(composePrompt({ prompt: byId('writing-summary').prompt }).text.includes('"Research the latest prices and debug the script."'));
});

test('data and planning samples retain concrete supplied material and an identifiable current task', () => {
  const data = inspect('data-small-csv'), plan = inspect('planning-bounded');
  assert.ok(data.taskDepth.profiles.some(profile => profile.id === 'data_analysis'));
  assert.ok(plan.taskDepth.profiles.some(profile => profile.id === 'planning'));
  for (const id of ['data-small-csv', 'planning-bounded', 'design-user-flow', 'research-bounded']) assert.notEqual(inspect(id).readiness.status, 'clarify', id);
  assert.ok(composePrompt({ prompt: byId('data-small-csv').prompt }).text.includes('Saturday,weekend,4,90'));
  assert.ok(composePrompt({ prompt: byId('planning-bounded').prompt }).text.includes('one room, paper and pencils'));
});
