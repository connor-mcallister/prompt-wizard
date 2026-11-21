import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzePrompt } from '../extension/core/analyze.js';
import { review } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';
import { TECHNICAL_RULE_REFS } from '../extension/core/technical-depth.js';
import { EVERYDAY_RULE_REFS } from '../extension/core/everyday-depth.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const analyze = input => analyzePrompt(typeof input === 'string' ? { prompt: input } : input, snapshot);
const idsFor = finding => [finding.id, ...(finding.replacesFindingIds ?? [])];
const find = (record, id) => record.findings.find(finding => idsFor(finding).includes(id));
const has = (record, id) => Boolean(find(record, id));
const doesNotHave = (record, ids, description) => assert.deepEqual(record.findings.filter(finding => idsFor(finding).some(id => ids.includes(id))).map(finding => finding.id), [], description);

test('generic help remains unresolved despite a topic, a long project description or code that contains directive words', () => {
  const vague = [
    'help', 'Could you please help?', 'Do the project.',
    'Help with our AI Librarian plugin project. We are working in Codex, have documents about rubrics, and are building a prototype for school.',
    'I need help.\n\nContext:\nOur AI Librarian plugin should review vague prompts and build proposals. We have a working Chrome extension, reference data and a local composer.',
    'Help.\n\n```javascript\nconst example = "Write a poem about the sea.";\n```',
  ];
  for (const prompt of vague) {
    const record = analyze(prompt);
    assert.ok(has(record, 'task-clarity'), prompt);
    assert.equal(record.readiness.status, 'clarify', prompt);
    const question = record.findings.find(finding => finding.id === 'task-clarity').clarification;
    assert.equal(question.answerRole, 'task');
    assert.equal(question.requiredForReadiness, true);
    assert.match(question.prompt, /do|task|help/i);
    assert.ok(!record.findings.some(finding => finding.id === 'domain-context'), 'An unconfirmed task should not become a guessed technical task');
  }
});

test('an apparent action with only a pronoun or generic project still asks what it concerns', () => {
  for (const prompt of ['Improve it.', 'Review this.', 'Make it better.', 'Build the project.']) {
    const record = analyze(prompt);
    assert.ok(has(record, 'subject-clarity'), prompt);
    assert.match(record.findings.find(finding => finding.id === 'subject-clarity').clarification.prompt, /subject|refer|material/i);
  }
});

test('naming a generic artifact is not enough to define its topic or function', () => {
  for (const prompt of ['Write an essay.', 'Create a plan.', 'Make a report.', 'Build an app.', 'Write code.']) {
    const record = analyze(prompt);
    assert.ok(['task-clarity', 'subject-clarity', 'outcome-clarity'].some(id => has(record, id)), prompt);
  }
  for (const prompt of ['Write a story about a fox.', 'Create a plan for a weekend camping trip.']) {
    doesNotHave(analyze(prompt), ['task-clarity', 'subject-clarity', 'outcome-clarity'], prompt);
  }
});

test('complete short questions and ordinary noun requests do not become task-clarity blockers', () => {
  const clear = [
    'Explain photosynthesis.', 'Define entropy.', 'What is entropy?', 'What is 2 + 2?',
    'Write a haiku about rain.', 'Tell me a joke.', 'Name three moons of Jupiter.',
    'A haiku about rain, please.', "I'd like a brief explanation of entropy.",
    'Can I get a comparison of solar and wind power?',
    'Explain the function of mitochondria.', 'Explain the data lifecycle.',
    'Explain the code of Hammurabi.', 'Explain the text encoding UTF-8.',
  ];
  for (const prompt of clear) {
    const record = analyze(prompt);
    doesNotHave(record, ['task-clarity', 'subject-clarity', 'missing-material'], prompt);
    assert.notEqual(record.readiness.status, 'clarify', prompt);
    assert.equal(composePrompt({ prompt }).canUse, true, 'A concrete ordinary request must remain usable: ' + prompt);
  }
});

test('a specific task answer or explicit deliverable resolves vague help while project context alone does not', () => {
  const request = { prompt: 'Help with our plugin.', context: 'The plugin is an AI Librarian prototype in Chrome, built in Codex for school.' };
  assert.equal(analyze(request).readiness.status, 'clarify');
  const clarified = { ...request, answers: [{ questionId: 'task', answerRole: 'task', answer: 'Draft a checklist for testing whether each local rubric check produces an actionable question.' }] };
  doesNotHave(analyze(clarified), ['task-clarity'], 'A staged task answer is a real supplied instruction');
  assert.equal(composePrompt(clarified).canUse, true);
  const statedOutput = { ...request, goal: 'A checklist that helps us test whether each rubric is covered.' };
  doesNotHave(analyze(statedOutput), ['task-clarity'], 'The goal can name a concrete deliverable without an imperative verb');
  assert.equal(composePrompt(statedOutput).canUse, true);
});

test('staged subject and goal answers resolve the exact questions they answer', () => {
  const initial = { prompt: 'Improve it.' };
  assert.ok(has(analyze(initial), 'subject-clarity'));
  assert.ok(has(analyze(initial), 'outcome-clarity'));
  const clarified = { ...initial, answers: [
    { questionId: 'subject', answerRole: 'context', answer: 'The introduction to my essay about urban gardens.' },
    { questionId: 'goal', answerRole: 'goal', answer: 'Improve clarity while preserving my argument and factual claims.' },
  ] };
  doesNotHave(analyze(clarified), ['subject-clarity', 'outcome-clarity']);
  const deselected = { ...initial, answers: clarified.answers.map(answer => ({ ...answer, selected: false })) };
  assert.ok(has(analyze(deselected), 'subject-clarity'), 'Declining an answer must not silently resolve its question');
});

test('ordinary uncertainty responses do not count as supplying the missing subject or improvement goal', () => {
  const subject = analyze({ prompt: 'Improve it.', answers: [{ questionId: 'subject', answerRole: 'context', answer: 'I am not sure.' }] });
  assert.ok(has(subject, 'subject-clarity'));
  const outcome = analyze({ prompt: 'Improve this paragraph.\nText: The garden is open each Sunday.', goal: 'I do not know what I want.' });
  assert.ok(has(outcome, 'outcome-clarity'));
  assert.match(find(outcome, 'outcome-clarity').clarification.prompt, /what should improve/i, 'A specialized replacement must still ask for the unresolved improvement goal');
  const task = analyze({ prompt: 'Help.', answers: [{ questionId: 'task', answerRole: 'task', answer: 'I do not know yet.' }] });
  assert.equal(task.readiness.status, 'clarify');
});

test('a quoted title or an attachment claim is not the text the request asks to summarize', () => {
  for (const prompt of ['Summarize this article.', 'Summarize this article titled "Memory".']) assert.ok(has(analyze(prompt), 'missing-material'), prompt);
  const planned = analyze({ prompt: 'Summarize this article.', context: 'I will attach the article in the recipient tool.' });
  doesNotHave(planned, ['missing-material'], 'An explicitly stated plan to attach material is a deliberate recipient-side boundary');
});

test('ordinary pasted prose, labeled material, quoted translation input and code all count as supplied material', () => {
  const inputs = [
    { prompt: 'Review the following paragraph.\nThe garden is open each Sunday.' },
    { prompt: 'Review this paragraph.', context: 'Text: The garden is open each Sunday.' },
    { prompt: 'Translate "hello" to Spanish.' },
    { prompt: 'Explain this function.\nfunction total(items) { return items.length; }' },
    { prompt: 'Summarize this passage.', answers: [{ questionId: 'material', answerRole: 'context', answer: 'The garden is open each Sunday and welcomes all neighbors.' }] },
  ];
  for (const input of inputs) doesNotHave(analyze(input), ['missing-material', 'task-clarity'], JSON.stringify(input));
});

test('audience checks distinguish an absent audience from an explicit named recipient or knowledge level', () => {
  assert.ok(has(analyze('Draft a tutorial about JavaScript arrays.'), 'audience-context'));
  for (const prompt of ['Write a thank-you email to Maya for hosting dinner.', 'Draft a tutorial about JavaScript arrays for novice developers.', 'Write a guide to composting for beginners.']) {
    doesNotHave(analyze(prompt), ['audience-context'], prompt);
  }
  const answered = { prompt: 'Draft a tutorial about JavaScript arrays.', answers: [{ questionId: 'audience', answerRole: 'context', answer: 'Novice developers who know variables and loops.' }] };
  doesNotHave(analyze(answered), ['audience-context']);
});

test('scope, success, format and environment checks activate separately and accept relevant supplied limits', () => {
  assert.ok(has(analyze('Explain everything about machine learning.'), 'scope-bounds'));
  doesNotHave(analyze('Explain everything about machine learning, but start with a six-item outline focused on supervised learning.'), ['scope-bounds']);
  assert.ok(has(analyze('Select a laptop.'), 'success-criteria'));
  doesNotHave(analyze('Select a laptop based on Linux compatibility and a maximum budget of $1000.'), ['success-criteria']);
  assert.ok(has(analyze('Compare local caching approaches for a shared desktop plugin.'), 'output-format'));
  doesNotHave(analyze('Compare local caching approaches for a shared desktop plugin in a table.'), ['output-format']);
  assert.ok(has(analyze('Build a script that renames files.'), 'domain-context'));
  doesNotHave(analyze({ prompt: 'Build a script that renames files.', context: 'Use Python 3.12 on Windows and preserve file extensions.' }), ['domain-context']);
});

test('an explicit priority is a meaningful improvement direction even without a canned quality adjective', () => {
  const prompt = 'Recommend a laptop for software development. Prioritize Linux compatibility under $1000.';
  doesNotHave(analyze(prompt), ['outcome-clarity', 'success-criteria'], prompt);
  const optional = analyze('Improve this paragraph.\nText: The garden is open each Sunday.');
  assert.ok(has(optional, 'outcome-clarity'));
  doesNotHave(analyze({ prompt: 'Improve this paragraph.\nText: The garden is open each Sunday.', goal: 'Make the opening more inviting while preserving its meaning.' }), ['outcome-clarity']);
});

test('the vague-help review remains actionable when optional suggestion preferences are off', () => {
  const result = review({ prompt: 'help', preferences: { offerContext: false, offerFormat: false, offerAssumptions: false } }, snapshot);
  assert.ok(has(result.analysis, 'task-clarity'));
  assert.equal(result.questions.filter(question => question.id === 'task').length, 1);
  assert.equal(result.questions.find(question => question.id === 'task').answerRole, 'task');
  assert.ok(!result.suggestions.some(suggestion => suggestion.id === 'debugging'));
});

test('all local checks and definition coverage are explicit while findings retain exact source provenance', () => {
  const input = { prompt: 'Help with my plugin.', context: 'This is a Chrome extension for school.' };
  const record = analyze(input);
  const baseChecks = ['task-clarity', 'subject-clarity', 'outcome-clarity', 'missing-material', 'audience-context', 'output-format', 'success-criteria', 'scope-bounds', 'domain-context', 'instruction-conflict', 'rewrite-conflict', 'length-conflict', 'leading-premise', 'evidence-grounding', 'current-information', 'privacy-boundary', 'demographic-generalization', 'high-stakes-context', 'action-boundary', 'untrusted-instructions', 'fabricated-evidence'];
  const expectedChecks = [...baseChecks, ...Object.keys(TECHNICAL_RULE_REFS), ...Object.keys(EVERYDAY_RULE_REFS)];
  assert.equal(expectedChecks.length, 47);
  assert.equal(new Set(record.checks.map(check => check.id)).size, 47);
  assert.deepEqual(record.checks.map(check => check.id).sort(), expectedChecks.sort(), 'All base checks and every scoped task-depth dimension remain in the registry');
  assert.equal(record.coverage.length, 167);
  assert.equal(record.score, undefined);
  assert.ok(record.coverage.every(row => row.criterionAssessment === 'not_assessed'));
  assert.ok(record.coverage.filter(row => row.mode === 'external_evidence').every(row => row.status === 'not_assessed'));
  assert.ok(record.checks.every(check => check.status !== 'pass' && check.status !== 'safe'));
  for (const finding of record.findings) {
    assert.ok(finding.explanation && finding.action, finding.id);
    assert.equal(finding.effectStatus, 'not_tested');
    for (const ref of finding.criterionRefs) {
      const actual = snapshot.criteria.find(definition => definition.id === ref.id);
      assert.ok(actual); assert.equal(ref.label, actual.label); assert.deepEqual(ref.locator, actual.locator);
    }
    for (const item of finding.evidence) {
      const source = item.origin === 'prompt' ? input.prompt : item.origin === 'context' ? input.context : null;
      assert.ok(source !== null, 'This fixture uses prompt/context evidence only');
      assert.equal(source.slice(item.start, item.end), item.text);
    }
  }
});
