import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { review, promptHelp, sanitizePreferences } from '../extension/core/review.js';
import { explainAnalysis, explainCriteriaCoverage, explainRevision } from '../extension/core/explain.js';
import { RevisionSession } from '../extension/core/revision-session.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const flatten = value => typeof value === 'string' ? value : Array.isArray(value) ? value.map(flatten).join('\n') : value && typeof value === 'object' ? Object.values(value).map(flatten).join('\n') : '';

test('active findings produce targeted questions even when optional context suggestions are off', () => {
  const finding = { id: 'unclear-task', status: 'needs_attention', clarification: { id: 'task', prompt: 'What action should the recipient take, and what should it concern?', answerRole: 'task', requiredForReadiness: true } };
  const analysis = { findings: [finding, structuredClone(finding)], learningIntent: { helpMode: 'unspecified' }, input: { prompt: 'help', context: '', answers: [] } };
  const options = promptHelp('help', { taskId: 'general', cues: [] }, sanitizePreferences({ offerContext: false }), analysis);
  assert.equal(options.questions.length, 1);
  assert.equal(options.questions[0].id, 'task');
  assert.equal(options.questions[0].answerRole, 'task');
  assert.equal(options.questions[0].requiredForReadiness, true);
  assert.equal(options.questions[0].findingId, finding.id);
  assert.equal(options.suggestions.some(item => item.id === 'context'), false, 'A generic ask-for-context block must not replace the task question');
});

test('writing refinements preserve a hints boundary and link only findings that exist', () => {
  const result = review({ prompt: 'Help me improve my essay with hints only. I want to develop my own answer.' }, snapshot);
  const boundary = result.suggestions.find(item => item.id === 'learning-boundary');
  assert.ok(boundary);
  assert.doesNotMatch(boundary.text, /bug|fix|corrected code|replacement code|repair/i);
  assert.ok(boundary.text.includes('pause for my attempt'));
  for (const suggestion of result.suggestions) for (const id of suggestion.findingIds ?? []) assert.ok(result.analysis.findings.some(finding => finding.id === id), `Unknown finding link ${id}`);
});

test('vague help is flagged, and a supplied task is used by composition rather than invented', () => {
  const initial = review({ prompt: 'help' }, snapshot);
  assert.equal(initial.analysis.readiness.status, 'clarify');
  assert.deepEqual(initial.questions.map(question => question.id), ['task'], 'Clarify the intended action before adding generic context or format questions');
  assert.equal(initial.suggestions.some(suggestion => ['context', 'format'].includes(suggestion.id)), false);
  const question = initial.questions.find(q => q.answerRole === 'task');
  assert.ok(question, 'The missing action and subject need a targeted question');
  assert.equal(question.requiredForReadiness, true);
  const session = new RevisionSession();
  const incomplete = session.generate({ prompt: 'help' });
  assert.equal(incomplete.record.validation.requiresClarification, true);
  assert.equal(session.canUse({ prompt: 'help' }), false);
  const answer = 'Explain photosynthesis for a middle-school biology class using three bullet points.';
  session.setAnswer(question.id, question.prompt, answer, question.answerRole);
  const clarified = review({ prompt: 'help', analysisInput: { answers: session.getAnswers() } }, snapshot);
  assert.notEqual(clarified.analysis.readiness.status, 'clarify');
  assert.equal(clarified.questions.some(q => q.id === question.id), false);
  const candidate = session.generate({ prompt: 'help' });
  assert.equal(candidate.record.validation.requiresClarification, false);
  assert.equal(session.canUse({ prompt: 'help' }), true);
  assert.ok(candidate.text.includes(answer));
  assert.equal(session.getAnswers()[0].answerRole, 'task');
});

test('all source definitions have readable coverage without becoming automatic passes', () => {
  const result = review({ prompt: 'help' }, snapshot);
  const view = explainCriteriaCoverage(result.analysis, snapshot);
  const considered = Number(view.facts.find(fact => fact.label === 'Local checks considered').value);
  const applied = Number(view.facts.find(fact => fact.label === 'Checks applied to this input').value);
  const deferred = Number(view.facts.find(fact => fact.label === 'Checks not applied to this request').value);
  assert.equal(considered, result.analysis.checks.length);
  assert.ok(deferred > 0);
  assert.equal(applied + deferred, considered);
  const rows = view.sections.flatMap(part => part.table?.rows ?? []);
  assert.equal(rows.length, snapshot.criteria.length);
  assert.equal(rows.length, 167);
  assert.ok(view.sections.some(part => part.title.includes('wizard controls')));
  assert.ok(view.sections.some(part => part.title.includes('other evidence')));
  assert.ok(rows.some(row => row[2] === 'Other evidence needed'));
  assert.doesNotMatch(rows.map(row => row[2]).join('\n'), /passed|100%|perfect|safe|reliable/i);
  assert.match(flatten(view), /not a pass|not an observed usability/);
  assert.match(flatten(explainAnalysis({ analysis: result.analysis }, snapshot)), /What action|task|recipient/i);
});

test('an incomplete generated task has a readable recovery explanation', () => {
  const session = new RevisionSession();
  const candidate = session.generate({ prompt: 'help' });
  const view = explainRevision(candidate);
  const recovery = view.sections.find(part => part.title === 'The intended task still needs clarification');
  assert.ok(recovery);
  assert.ok(recovery.paragraphs[0].trim().length > 20);
  assert.doesNotMatch(recovery.paragraphs[0], /requiresClarification|undefined|\{.*\}/);
});
