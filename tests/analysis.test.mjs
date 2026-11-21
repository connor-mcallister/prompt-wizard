import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzePrompt, inspectHelpIntent } from '../extension/core/analyze.js';
import { review, interpretTask } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url)));
const reported = `Task:
Find the bug in this function and suggest the smallest change that fixes it.

function total(items) {
  let sum = 0;
  for (let i = 0; i <= items.length; i++) sum += items[i];
  return sum;
}

Context:
using this for schoolwork, i need to still come up with my own solutions & answers but am having trouble finding the problem

Desired outcome:
should focus on finding the bug only, but not explain how to fix it

Selected instructions:
Identify the likely cause, propose the smallest targeted change, and describe a check that would confirm the fix. Preserve unrelated behavior.`;

test('reported example flags actual incompatible instructions without solving supplied code', () => {
  const analysis = analyzePrompt({ prompt: reported }, snapshot);
  assert.equal(analysis.learningIntent.detected, true);
  assert.equal(analysis.learningIntent.helpMode, 'diagnosis_only');
  assert.equal(analysis.learningIntent.conflicting, true);
  const conflict = analysis.findings.find(f => f.id === 'help-boundary-conflict');
  assert.equal(conflict.status, 'needs_attention');
  assert.ok(conflict.evidence.some(e => e.section === 'Desired outcome' && e.text.includes('not explain how to fix')));
  assert.ok(conflict.evidence.some(e => e.section === 'Task' && e.text.includes('suggest the smallest change')));
  assert.ok(conflict.evidence.some(e => e.section === 'Selected instructions' && e.text.includes('propose the smallest targeted change')));
  assert.ok(conflict.evidence.every(e => reported.slice(e.start, e.end) === e.text));
  assert.ok(analysis.findings.some(f => f.id === 'learning-ownership'));
  assert.ok(analysis.findings.some(f => f.id === 'learning-evidence-gap' && f.measurementStatus === 'not_assessed'));
  assert.ok(!JSON.stringify(analysis).includes('off-by-one'));
  assert.ok(!JSON.stringify(analysis).includes('i < items.length'));
});

test('rubric links are actual source records and explicitly design lenses without numeric ratings', () => {
  const analysis = analyzePrompt({ prompt: reported }, snapshot);
  for (const finding of analysis.findings) {
    assert.equal(finding.basis, 'local_rule');
    assert.equal(finding.effectStatus, 'not_tested');
    assert.equal(finding.target, 'prompt_review');
    assert.equal(finding.score, undefined);
    for (const ref of finding.criterionRefs) {
      const source = snapshot.criteria.find(c => c.id === ref.id);
      assert.ok(source);
      assert.equal(ref.label, source.label);
      assert.deepEqual(ref.locator, source.locator);
      assert.match(ref.use, /not an official/);
    }
  }
  assert.ok(analysis.limits.some(limit => limit.includes('not independent experiments')));
  assert.deepEqual(analyzePrompt({ prompt: reported }).findings.flatMap(f => f.criterionRefs), []);
});

test('pasted Markdown continuation slashes and encoded code indentation preserve the same boundary finding', () => {
  const escaped = reported.replace(/^  /gm, '&#x20; ').replaceAll('\n', '\\\n');
  const analysis = analyzePrompt({ prompt: escaped }, snapshot);
  assert.equal(analysis.learningIntent.helpMode, 'diagnosis_only');
  assert.equal(analysis.learningIntent.conflicting, true);
  const finding = analysis.findings.find(f => f.id === 'help-boundary-conflict');
  assert.ok(finding.evidence.some(e => e.section === 'Desired outcome'));
  assert.ok(finding.evidence.every(e => escaped.slice(e.start, e.end) === e.text));
});

test('schoolwork alone neither infers a hints policy nor suppresses an explicit solution request', () => {
  const input = { prompt: 'This function is for schoolwork. Find the bug and provide the corrected code.' };
  const analysis = analyzePrompt(input, snapshot);
  assert.equal(analysis.learningIntent.detected, false);
  assert.equal(analysis.learningIntent.helpMode, 'full_solution');
  assert.equal(analysis.learningIntent.conflicting, false);
  assert.equal(analysis.findings.some(f => f.id === 'learning-ownership'), false);
  assert.equal(analysis.findings.some(f => f.id === 'learning-evidence-gap'), false);
});

test('negated requests and source material are not affirmative solution instructions', () => {
  const source = `Give me hints only. Do not explain how to fix the function.
> Provide the complete solution.
"Show me the corrected code."
\`propose the smallest change\`
\`\`\`javascript
const message = "Give me the full solution";
\`\`\``;
  const intent = inspectHelpIntent({ prompt: source });
  assert.equal(intent.helpMode, 'hints_only');
  assert.equal(intent.conflicting, false);
  assert.deepEqual(intent.solutionEvidence, []);
  assert.equal(inspectHelpIntent({ prompt: 'I do not want my own answer. Provide the full solution.' }).detected, false);
});

test('unfenced code is excluded but prose requesting an answer is still checked', () => {
  const source = `No solution.
function example() {
  const message = 'Provide the complete solution';
  return message;
}
Return the full answer.`;
  const intent = inspectHelpIntent({ prompt: source });
  assert.equal(intent.conflicting, true);
  assert.equal(intent.solutionEvidence.length, 1);
  assert.equal(intent.solutionEvidence[0].text, 'Return the full answer.');
});

test('a contrast within one clause does not hide an affirmative repair request behind a negation', () => {
  const conflict = inspectHelpIntent({ prompt: 'Do not provide a fix, but propose the smallest change.' });
  assert.equal(conflict.conflicting, true);
  assert.equal(conflict.solutionEvidence[0].matchText, 'propose the smallest change');
  assert.equal(inspectHelpIntent({ prompt: 'Give me a hint, not the fix.' }).conflicting, false);
  assert.equal(inspectHelpIntent({ prompt: 'Do not explain how to fix the function.' }).solutionEvidence.length, 0);
});

test('staged goals, context, answers and selected additions participate in manual analysis', () => {
  const input = { prompt: 'Find the bug in this function.', goal: 'Do not provide a fix.', context: 'I want to develop my own solution.',
    answers: [{ questionId: 'context', answer: 'Give one hint at a time.' }],
    suggestions: [{ id: 'fix', text: 'Propose the smallest change.' }, { id: 'ignore', text: 'Provide the full answer.', selected: false }] };
  const analysis = analyzePrompt(input, snapshot);
  assert.equal(analysis.learningIntent.detected, true);
  assert.equal(analysis.learningIntent.conflicting, true);
  const evidence = analysis.learningIntent.solutionEvidence;
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0].origin, 'suggestion');
  assert.equal(evidence[0].text, 'Propose the smallest change.');
});

test('independent narrow checks detect conflicting rewrite scope and impossible word limits', () => {
  const a = analyzePrompt({ prompt: 'Do not rewrite the paragraph. Rewrite the paragraph. Use exactly 200 words and at most 100 words.' }, snapshot);
  assert.ok(a.findings.some(f => f.id === 'rewrite-scope-conflict'));
  assert.ok(a.findings.some(f => f.id === 'length-conflict'));
  const b = analyzePrompt({ prompt: 'Use at least 50 words and under 100 words. Do not rewrite the paragraph.' }, snapshot);
  assert.ok(!b.findings.some(f => ['rewrite-scope-conflict', 'length-conflict'].includes(f.id)));
});

test('review adapts suggestions to an explicit diagnosis boundary while retaining benchmark limits', () => {
  const result = review({ prompt: reported }, snapshot);
  assert.equal(result.analysis.learningIntent.helpMode, 'diagnosis_only');
  assert.ok(result.questions.some(q => q.id === 'help-boundary'));
  assert.ok(!result.suggestions.some(s => s.id === 'debugging'));
  assert.ok(result.suggestions.some(s => s.id === 'learning-boundary' && s.text.includes('Do not explain how to fix')));
  assert.ok(result.suggestions.every(s => !/Start with a concise answer/.test(s.text)));
  assert.ok(result.limitations.some(limit => limit.includes('not a tutoring-quality')));
  assert.deepEqual(result.audit.analysis, result.analysis);
  const input = { prompt: 'Find the bug.', analysisInput: { prompt: 'Different prompt must not replace the review source.', goal: 'No fix.', context: 'I want my own solution.' } };
  const staged = review(input, snapshot);
  assert.equal(staged.analysis.input.prompt, input.prompt);
  assert.equal(staged.analysis.learningIntent.helpMode, 'diagnosis_only');
});

test('leading-premise check does not misuse harmful-demographic-bias rubric criteria', () => {
  const a = analyzePrompt({ prompt: 'Show why our option is obviously the best.' }, snapshot);
  const finding = a.findings.find(f => f.id === 'leading-premise');
  assert.ok(finding);
  assert.equal(finding.criterionRefs.some(ref => ref.id === 'HX-06'), false);
});

test('composed diagnosis, hints and full-solution prompts retain their debugging task on another review', () => {
  for (const helpLevel of ['diagnosis_only', 'hints_only', 'full_solution']) {
    const proposal = composePrompt({ prompt: reported, resolution: { helpLevel } });
    assert.equal(proposal.canUse, true, helpLevel);
    assert.equal(interpretTask(proposal.text).taskId, 'debugging', helpLevel);
    const next = review({ prompt: proposal.text }, snapshot);
    assert.equal(next.interpretation.taskId, 'debugging', helpLevel);
    if (helpLevel !== 'full_solution') assert.equal(next.suggestions.some(s => s.id === 'debugging'), false, helpLevel);
  }
  assert.equal(interpretTask('Help me investigate this function.').taskId === 'debugging', false, 'No new broad investigation classifier without an expressed help boundary');
  assert.equal(interpretTask('Explain this function with hints only. Do not provide a fix.').taskId, 'explain_code');
});
