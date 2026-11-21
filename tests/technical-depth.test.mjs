import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { segmentsFor, collect, evidence } from '../extension/core/analyze.js';
import { evaluateTechnicalDepth, TECHNICAL_DEPTH_RULES, TECHNICAL_RULE_REFS } from '../extension/core/technical-depth.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const run = input => evaluateTechnicalDepth({ input, segments: segmentsFor(input), collect, evidence });
const ids = result => result.findings.map(finding => finding.id);
const found = (input, id) => run(input).findings.find(finding => finding.id === id);

test('technical dimensions retain actual criterion references and remain advisory local preparation', () => {
  const result = run({ prompt: 'Write a brief poem about the sea.' });
  assert.equal(result.checks.length, 10);
  assert.deepEqual(result.findings, []);
  assert.ok(result.checks.every(check => check.status === 'not_assessed'));
  assert.equal(Object.keys(TECHNICAL_DEPTH_RULES).length, 10);
  for (const refs of Object.values(TECHNICAL_RULE_REFS)) for (const id of refs) assert.ok(snapshot.criteria.some(criterion => criterion.id === id), id);
  for (const finding of run({ prompt: 'Debug my Java function.' }).findings) {
    assert.equal(finding.status, 'review');
    assert.equal(finding.clarification.requiredForReadiness, false);
    assert.equal(finding.clarification.optional, true);
    assert.equal(finding.basis, 'local_rule');
    assert.equal(finding.effectStatus, 'not_tested');
    assert.ok(finding.explanation && finding.action && finding.clarification.example);
  }
});

test('debugging separates behavior and reproduction, resolving only the dimension actually supplied', () => {
  const source = { prompt: 'Help me debug my Java function. It returns the wrong total. Give hints only.' };
  assert.deepEqual(ids(run(source)), ['debug-behavior', 'debug-reproduction']);
  const expected = { ...source, answers: [{ questionId: 'debug-behavior', answerRole: 'context', answer: 'It should return 6 but actually returns 9.' }] };
  assert.deepEqual(ids(run(expected)), ['debug-reproduction']);
  const complete = { ...expected, answers: [...expected.answers, { questionId: 'debug-reproduction', answerRole: 'context', answer: 'Input: [1, 2, 3]. Run total with that list.' }] };
  assert.deepEqual(ids(run(complete)), []);
  for (const answer of ['yes', 'I am not sure.', '[your answer]', 'It is for school.', 'The language is Java 17.']) {
    assert.ok(found({ ...source, answers: [{ questionId: 'debug-behavior', answerRole: 'context', answer }] }, 'debug-behavior'), answer);
  }
  assert.doesNotMatch(JSON.stringify(run(source).findings), /off.by.one|i <|corrected code:\n/i, 'The check must not solve the supplied defect');
});

test('structured supplied reproduction facts count even when their body is source material', () => {
  const input = { prompt: 'Debug my Java function.\n\nInput: [1, 2, 3]\nExpected: 6\nActual: 9\n' };
  assert.deepEqual(ids(run(input)), []);
});

test('labeled unknowns and form placeholders are not supplied expected results or reproduction inputs', () => {
  const prompt = 'Debug my Java function. It returns the wrong total.';
  for (const answer of ['Expected: unknown; Actual: unknown; Input: [your input]', 'Expected: correct total. Actual: not sure. Input: unknown.']) {
    const result = run({ prompt, answers: [{ questionId: 'debug-behavior', answerRole: 'context', answer }] });
    assert.ok(ids(result).includes('debug-behavior'), answer);
    assert.ok(ids(result).includes('debug-reproduction'), answer);
  }
});

test('implementation requests ask for a contract and meaningful verification without imposing an interface', () => {
  const source = { prompt: 'Write a Python function to combine invoices.' };
  assert.deepEqual(ids(run(source)), ['code-contract', 'code-verification']);
  const contract = { ...source, answers: [{ questionId: 'code-contract', answerRole: 'context', answer: 'It takes a list of invoice amounts and returns their total without changing the list.' }] };
  assert.deepEqual(ids(run(contract)), ['code-verification']);
  const complete = { ...contract, answers: [...contract.answers, { questionId: 'code-verification', answerRole: 'context', answer: 'Include unit tests for ordinary, empty and invalid inputs.' }] };
  assert.deepEqual(ids(run(complete)), []);
  assert.ok(found({ ...source, answers: [{ questionId: 'code-contract', answer: 'It must be fast.' }] }, 'code-contract'));
  assert.deepEqual(ids(run({ prompt: 'Write a Python function that accepts a list of numbers and returns their sum. Include unit tests for empty and invalid inputs.' })), []);
});

test('data analysis distinguishes the question, definitions and cleaning policy', () => {
  const source = { prompt: 'Analyze the sales dataset.' };
  assert.deepEqual(ids(run(source)), ['data-question', 'data-definitions', 'data-quality']);
  const question = { ...source, answers: [{ questionId: 'data-question', answerRole: 'goal', answer: 'Compare monthly revenue by region.' }] };
  assert.deepEqual(ids(run(question)), ['data-definitions', 'data-quality']);
  const complete = { ...question, answers: [...question.answers,
    { questionId: 'data-definitions', answerRole: 'context', answer: 'Columns are order date, region and amount. One row represents an order; amount is in USD.' },
    { questionId: 'data-quality', answerRole: 'context', answer: 'Report missing values and duplicates first. Keep original records and propose any exclusions for review.' },
  ] };
  assert.deepEqual(ids(run(complete)), []);
  assert.ok(found({ ...source, answers: [{ questionId: 'data-question', answer: 'Find something interesting.' }] }, 'data-question'));
  assert.ok(found({ ...source, answers: [{ questionId: 'data-definitions', answer: 'The data is in a spreadsheet.' }] }, 'data-definitions'));
  assert.deepEqual(run({ prompt: 'Calculate 2 + 3.' }).profiles, [], 'Simple arithmetic is not a dataset-cleaning workflow');
});

test('design refinement focuses on the user flow and relevant interaction needs', () => {
  const source = { prompt: 'Design a dashboard for nurses.' };
  assert.deepEqual(ids(run(source)), ['design-user-flow', 'design-access']);
  const flow = { ...source, answers: [{ questionId: 'design-user-flow', answerRole: 'context', answer: 'Nurses need to find an unassigned patient, open the record and confirm an assignment.' }] };
  assert.deepEqual(ids(run(flow)), ['design-access']);
  assert.deepEqual(ids(run({ ...flow, answers: [...flow.answers, { questionId: 'design-access', answerRole: 'context', answer: 'Use labeled controls, keyboard navigation and a small-screen responsive layout.' }] })), []);
  assert.ok(found({ ...source, answers: [{ questionId: 'design-user-flow', answer: 'Use green and white.' }] }, 'design-user-flow'));
});

test('automation asks for selection and completion rather than duplicating confirmation authority', () => {
  const source = { prompt: 'Rename all files in the project folder.' };
  const finding = found(source, 'automation-scope');
  assert.ok(finding);
  assert.match(finding.clarification.prompt, /included or excluded.*report/i);
  assert.ok(!finding.refines.includes('action-boundary'), 'External authority remains a separate risk decision');
  assert.deepEqual(ids(run({ ...source, answers: [{ questionId: 'automation-scope', answerRole: 'context', answer: 'Only CSV files in the imports folder. Report counts of changed, skipped and failed files.' }] })), []);
  assert.ok(found({ ...source, answers: [{ questionId: 'automation-scope', answer: 'Only CSV files.' }] }, 'automation-scope'), 'Selection alone is not completion handling');
});

test('explicitly delegated dimensions do not demand facts a user deliberately asks the recipient to establish first', () => {
  assert.deepEqual(ids(run({ prompt: 'Write a Python function to combine invoices. Propose an input/output contract for review before implementation. Suggest tests for review before implementing.' })), []);
  assert.deepEqual(ids(run({ prompt: 'Analyze the dataset. Propose analysis questions for review first. Ask about column meanings and units before calculating. Report missing values and duplicates before changes.' })), []);
});

test('technical topics in a prompt-writing deliverable, quotation, code or background do not activate direct technical work', () => {
  for (const prompt of [
    'Draft a prompt for debugging Java code.',
    'Write a prompt that asks a model to analyze a dataset.',
    'Explain what debugging means.',
    'Summarize this paragraph.\nText: Build an API and design a dashboard.',
    'Write a fictional story.\n> Debug the Java function.\n"Analyze the dataset."\n```js\nconst request = "Design a dashboard";\n```',
    'Help.\n\nContext:\nWe are building an app and analyzing a dataset for school.',
  ]) {
    assert.deepEqual(run({ prompt }).profiles, [], prompt);
    assert.deepEqual(run({ prompt }).findings, [], prompt);
  }
  assert.deepEqual(run({ prompt: 'Write a brief poem.', context: 'The team is designing a website and writing code.' }).profiles, []);
});

test('a task-role answer activates relevant depth while evidence still points at the actual supplied request', () => {
  const input = { prompt: 'help', answers: [{ questionId: 'task', answerRole: 'task', answer: 'Debug my Java function.' }] };
  const result = run(input);
  assert.deepEqual(result.profiles.map(profile => profile.id), ['debugging']);
  for (const finding of result.findings) for (const item of finding.evidence) {
    assert.equal(item.origin, 'answer');
    assert.equal(item.questionId, 'task');
    assert.equal(input.answers[0].answer.slice(item.start, item.end), item.text);
  }
  assert.deepEqual(run({ prompt: 'Debug my Java function.', answers: [{ questionId: 'task', answerRole: 'context', answer: 'Design a dashboard.' }] }).profiles.map(profile => profile.id), ['debugging']);
});
