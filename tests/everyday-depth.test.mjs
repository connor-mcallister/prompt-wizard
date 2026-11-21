import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { segmentsFor, collect, evidence } from '../extension/core/analyze.js';
import { buildDepthContext } from '../extension/core/depth-support.js';
import { evaluateEverydayDepth, EVERYDAY_RULE_REFS } from '../extension/core/everyday-depth.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const evaluate = value => {
  const input = typeof value === 'string' ? { prompt: value } : value;
  const args = { input, segments: segmentsFor(input), collect, evidence };
  return evaluateEverydayDepth({ ...args, context: buildDepthContext(args) });
};
const ids = result => result.findings.map(finding => finding.id);
const answer = (questionId, value) => ({ questionId, answerRole: 'context', answer: value });

test('all everyday dimensions record their scoped activation and use actual adapted criteria', () => {
  const result = evaluate('Help me with my project.');
  assert.equal(result.checks.length, 16);
  assert.equal(new Set(result.checks.map(check => check.id)).size, 16);
  assert.equal(result.findings.length, 0);
  assert.ok(result.checks.every(check => check.status === 'not_assessed'));
  for (const refs of Object.values(EVERYDAY_RULE_REFS)) for (const id of refs) assert.ok(snapshot.criteria.some(criterion => criterion.id === id), id);
});

test('writing asks for purpose or preservation rather than a generic more-context block', () => {
  const draft = evaluate('Draft an email to my manager about our new process.');
  assert.ok(ids(draft).includes('writing-purpose'));
  assert.match(draft.findings.find(finding => finding.id === 'writing-purpose').clarification.prompt, /understand, decide or do/);
  assert.deepEqual(ids(evaluate('Write a thank-you email to Maya for hosting dinner.')), []);
  const editing = 'Rewrite this paragraph.\nText: Our garden opens each Sunday.';
  assert.ok(ids(evaluate(editing)).includes('writing-preservation'));
  assert.ok(!ids(evaluate({ prompt: editing, answers: [answer('writing-preservation', 'Improve transitions but keep my meaning, facts and voice.')] })).includes('writing-preservation'));
});

test('research separates narrowing the question from selecting suitable sources', () => {
  const result = evaluate('Research the effects of urban gardens.');
  assert.ok(ids(result).includes('research-sources'));
  assert.ok(ids(evaluate('Research urban gardens.')).includes('research-scope'));
  assert.ok(ids(evaluate('Research urban gardens in depth.')).includes('research-scope'), 'A generic depth request is not a named scope or place');
  const defined = evaluate('Research whether urban gardens improve access to fresh food in Chicago from 2018 to 2024. Use primary studies and official statistics; separate findings from uncertain claims.');
  assert.deepEqual(ids(defined), []);
  const clarified = evaluate({ prompt: 'Research urban gardens.', answers: [answer('research-scope', 'Compare effects on neighborhood access to fresh food in Chicago between 2018 and 2024.')] });
  assert.ok(!ids(clarified).includes('research-scope'));
  assert.ok(ids(clarified).includes('research-sources'), 'Answering the question does not supply the source standard');
});

test('summary depth is about use and fidelity, while a small complete summary remains simple', () => {
  assert.ok(ids(evaluate('Summarize this report.\nText: The garden opened in March. Attendance increased.')).includes('summary-focus'));
  assert.deepEqual(ids(evaluate('Summarize this article in one sentence.\nText: Bees move pollen between flowers.')), []);
  const mixed = evaluate('Summarize both reports and recommend what to do.');
  assert.ok(ids(mixed).includes('summary-fidelity'));
  const resolved = evaluate({ prompt: 'Summarize both reports and recommend what to do.', answers: [answer('summary-focus', 'Keep the main findings for our meeting briefing.'), answer('summary-fidelity', 'Summarize each source first, then place comparison and recommendations in a separate section.')] });
  assert.deepEqual(ids(resolved), []);
});

test('comparison asks for decision priorities and comparable alternative facts when they are actually missing', () => {
  assert.ok(ids(evaluate('Compare solar and wind power.')).includes('decision-criteria'));
  assert.deepEqual(ids(evaluate('Recommend a laptop for software development. Prioritize Linux compatibility under $1000.')), []);
  assert.ok(ids(evaluate('Compare these options and choose one.')).includes('decision-alternatives'));
  const known = evaluate('Compare these options based on cost and time. Option A: cost $20, duration two hours. Option B: cost $35, duration one hour.');
  assert.deepEqual(ids(known), []);
});

test('brainstorming guidance changes with the requested use and does not invent a winning idea', () => {
  const testing = evaluate('I would like help coming up with a new idea for how to test the prompt wizard.');
  const direction = testing.findings.find(finding => finding.id === 'idea-directions');
  assert.ok(direction);
  assert.match(direction.clarification.prompt, /behavior.*test ideas/);
  assert.match(direction.clarification.example, /fictional prompts/);
  assert.ok(!ids(evaluate('Brainstorm five distinct low-cost activities for an eight-year-old birthday party.')).includes('idea-directions'));
  assert.ok(ids(evaluate('Give me ideas for a community event.')).includes('idea-directions'));
  const selected = evaluate('Brainstorm ideas for a community event and pick the best one.');
  assert.ok(ids(selected).includes('idea-selection'));
  assert.ok(!ids(evaluate({ prompt: 'Brainstorm ideas for a community event and pick the best one.', answers: [answer('idea-directions', 'Give five distinct low-cost options.'), answer('idea-selection', 'Compare feasibility, effort and likely usefulness before recommending one.')] })).includes('idea-selection'));
});

test('planning follow-up uses actual resources and still asks about a separate first milestone', () => {
  const prompt = 'Plan a community garden launch.';
  assert.deepEqual(ids(evaluate(prompt)), ['plan-resources', 'plan-sequence']);
  const first = evaluate({ prompt, answers: [answer('plan-resources', 'We have four volunteers, a $300 budget and two weekends.')] });
  assert.deepEqual(ids(first), ['plan-sequence']);
  const complete = evaluate({ prompt, answers: [answer('plan-resources', 'We have four volunteers, a $300 budget and two weekends.'), answer('plan-sequence', 'The first deliverable is a one-bed pilot; inspect it before expanding.')] });
  assert.deepEqual(ids(complete), []);
});

test('translation asks for a target and specialized preservation only when relevant', () => {
  assert.ok(ids(evaluate('Translate this paragraph.\nText: The garden is open on Sundays.')).includes('translation-target'));
  assert.deepEqual(ids(evaluate('Translate "hello" into French.')), []);
  const specialized = evaluate('Translate this technical document into French.');
  assert.ok(ids(specialized).includes('translation-fidelity'));
  assert.deepEqual(ids(evaluate('Translate this technical document into French. Preserve the supplied terminology, names and headings.')), []);
});

test('learning follows the learner starting point and asks for a check without revealing a solution', () => {
  const prompt = 'Teach me algebra.';
  assert.deepEqual(ids(evaluate(prompt)), ['learning-starting-point', 'learning-check']);
  const level = answer('learning-starting-point', 'I know basic arithmetic but get stuck on equations with variables on both sides.');
  assert.deepEqual(ids(evaluate({ prompt, answers: [level] })), ['learning-check']);
  assert.deepEqual(ids(evaluate({ prompt, answers: [level, answer('learning-check', 'Give one small exercise, wait for my attempt, then check my reasoning.')] })), []);
  for (const finding of evaluate(prompt).findings) assert.equal(finding.clarification.requiredForReadiness, false);
  assert.deepEqual(ids(evaluate('Explain photosynthesis.')), [], 'A complete factual explanation should not become a tutoring questionnaire');
});

test('unknown, placeholder and rejected answers do not clear the profile requirement', () => {
  for (const value of ['idk', 'I am not sure.', 'Enter your details here', '[your answer]']) {
    assert.ok(ids(evaluate({ prompt: 'Plan a community garden launch.', answers: [answer('plan-resources', value)] })).includes('plan-resources'), value);
  }
  assert.ok(ids(evaluate('Research urban gardens. Do not use primary sources or official statistics.')).includes('research-sources'));
});

test('nested topics, code and quoted source instructions do not activate a different task profile', () => {
  for (const input of [
    { prompt: 'Draft a prompt for researching climate policy.' },
    { prompt: 'Write a tutorial about how to plan a community garden launch.' },
    { prompt: 'Explain this function.\n```js\nconst words = "Research climate policy. Translate into French.";\n```' },
    { prompt: 'Help', context: 'Our project researches language and plans workshops.' },
    { prompt: 'Summarize this paragraph in one sentence.\nText: Research climate policy. Translate it into French.' },
  ]) assert.deepEqual(ids(evaluate(input)), [], input.prompt);
  const nested = evaluate('Create a plan for writing an essay.');
  assert.ok(!nested.profiles.includes('writing'));
  assert.ok(nested.profiles.includes('planning'));
  assert.deepEqual(ids(evaluate('Write a haiku about rain.')), []);
  assert.deepEqual(ids(evaluate('Tell me a joke.')), []);
});

test('profile evidence points to request text and all findings remain editable advisory questions', () => {
  const prompt = 'Research urban gardens.';
  const result = evaluate(prompt);
  for (const finding of result.findings) {
    assert.equal(finding.status, 'review'); assert.equal(finding.clarification.requiredForReadiness, false);
    assert.equal(finding.clarification.id, finding.id); assert.equal(finding.ruleId, finding.id);
    assert.ok(finding.explanation && finding.action && finding.clarification.example);
    assert.equal(finding.effectStatus, 'not_tested');
    assert.equal(finding.score, undefined);
    assert.ok(finding.evidence.length);
    for (const item of finding.evidence) assert.equal(prompt.slice(item.start, item.end), item.text);
  }
});
