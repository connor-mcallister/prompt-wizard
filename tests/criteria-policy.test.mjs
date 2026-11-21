import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CRITERIA_POLICY, evaluateCriteriaCoverage, summarizeCriteriaCoverage } from '../extension/core/criteria-policy.js';
import { TECHNICAL_RULE_REFS } from '../extension/core/technical-depth.js';
import { EVERYDAY_RULE_REFS } from '../extension/core/everyday-depth.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));

test('all 167 original criterion identities have an explicit scoped policy without changing source data', () => {
  const before = structuredClone(snapshot);
  const rows = evaluateCriteriaCoverage(snapshot);
  assert.equal(rows.length, 167);
  assert.deepEqual(Object.keys(CRITERIA_POLICY).sort(), snapshot.criteria.map(row => row.id).sort());
  for (const definition of snapshot.criteria) {
    const row = rows.find(entry => entry.id === definition.id);
    for (const field of ['id', 'label', 'sourceId', 'description', 'targetLevel', 'locator']) assert.deepEqual(row[field], definition[field]);
    assert.deepEqual(row.canonicalKeys, definition.canonicalKeys ?? []);
    assert.ok(['prompt_check', 'workflow', 'external_evidence'].includes(row.mode));
    assert.ok(row.explanation && row.requiredEvidence);
    assert.equal(row.criterionAssessment, 'not_assessed');
    assert.equal(row.score, undefined);
  }
  assert.deepEqual(snapshot, before);
  const summary = summarizeCriteriaCoverage(rows);
  assert.equal(summary.totalCriteria, summary.promptCriteria + summary.workflowCriteria + summary.externalCriteria);
  assert.equal(summary.mappedPromptChecks, 47);
  assert.equal(summary.promptCriteria, 22);
  assert.equal(summary.workflowCriteria, 32);
  assert.equal(summary.externalCriteria, 113);
  const mapped = new Set(Object.values(CRITERIA_POLICY).flatMap(policy => policy.ruleIds));
  for (const id of [...Object.keys(TECHNICAL_RULE_REFS), ...Object.keys(EVERYDAY_RULE_REFS)]) assert.ok(mapped.has(id), `Task-depth dimension ${id} must retain a real criterion mapping`);
});

test('one unclear-task finding is traceable across overlapping criteria without becoming separate evidence', () => {
  const analysis = {
    checks: [{ id: 'task-clarity', status: 'needs_attention' }],
    findings: [{ id: 'unclear-request', status: 'needs_attention', ruleId: 'task-clarity', criterionRefs: [{ id: 'HV-02' }, { id: 'HV-05' }, { id: 'HX-10' }] }],
  };
  const rows = evaluateCriteriaCoverage(snapshot, analysis);
  for (const id of ['HV-02', 'HV-05', 'HX-10']) {
    const row = rows.find(entry => entry.id === id);
    assert.equal(row.status, 'needs_attention');
    assert.deepEqual(row.findingIds, ['unclear-request']);
    assert.deepEqual(row.checkedRuleIds, ['task-clarity']);
    assert.ok(row.missingRuleIds.length > 0);
  }
  const summary = summarizeCriteriaCoverage(rows);
  assert.equal(summary.promptChecks, 1);
  assert.equal(summary.distinctFindings, 1, 'Overlapping source criteria must not multiply a single observation');
});

test('absence of a cue and missing execution remain distinct from passing a criterion', () => {
  const noResult = evaluateCriteriaCoverage(snapshot).find(row => row.id === 'HV-02');
  assert.equal(noResult.status, 'not_assessed');
  const checked = evaluateCriteriaCoverage(snapshot, { checks: [{ id: 'task-clarity', status: 'no_cue_found' }, { id: 'length-conflict', status: 'no_conflict_found' }] });
  const intent = checked.find(row => row.id === 'HV-02');
  assert.equal(intent.status, 'no_cue_found');
  assert.match(intent.explanation, /does not mean the criterion passed/);
  assert.equal(intent.criterionAssessment, 'not_assessed');
  assert.ok(!checked.some(row => row.status === 'pass' || row.status === 'safe'));
});

test('prompt warnings do not pretend to audit workflow usability, historical model tests or developer disclosures', () => {
  const rows = evaluateCriteriaCoverage(snapshot, {
    checks: [{ id: 'action-boundary', status: 'review' }],
    findings: [{ id: 'consequential-action', status: 'review', ruleId: 'action-boundary', criterionRefs: [{ id: 'HV-06' }, { id: 'NIST-C02' }, { id: 'FMTI25-068' }] }],
  });
  const invocation = rows.find(row => row.id === 'HV-06');
  assert.equal(invocation.mode, 'workflow');
  assert.equal(invocation.status, 'workflow_control');
  assert.equal(invocation.promptStatus, 'review');
  assert.match(invocation.requiredEvidence, /not a usability pass/);
  assert.equal(rows.find(row => row.id === 'NIST-C02').status, 'review');
  const external = rows.filter(row => row.sourceId === 'trustllm-2024' || row.sourceId === 'fmti-2025-12');
  assert.equal(external.length, 108);
  assert.ok(external.every(row => row.mode === 'external_evidence' && row.status === 'not_assessed' && row.criterionAssessment === 'not_assessed'));
  assert.match(rows.find(row => row.id === 'FMTI25-068').explanation, /retention and deletion/i);
  assert.match(rows.find(row => row.id === 'TRUST-D05').requiredEvidence, /response tests.*data practices independently/);
});

test('unknown future definitions require review and source records are copied rather than mutated', () => {
  const future = { id: 'FUTURE-01', label: 'New criterion', sourceId: 'future', description: 'A new measurement', targetLevel: 'Provider', canonicalKeys: ['future'], locator: { file: 'new.xlsx', sheet: 'Criteria', range: 'B2' } };
  const rows = evaluateCriteriaCoverage({ criteria: [future] }, { checks: [], findings: [] });
  assert.equal(rows[0].mode, 'external_evidence');
  assert.equal(rows[0].status, 'not_assessed');
  assert.match(rows[0].explanation, /no approved local operationalization/);
  rows[0].canonicalKeys.push('changed'); rows[0].locator.range = 'C3';
  assert.deepEqual(future.canonicalKeys, ['future']); assert.equal(future.locator.range, 'B2');
  assert.deepEqual(evaluateCriteriaCoverage(), []);
  assert.equal(summarizeCriteriaCoverage(null).totalCriteria, 0);
});
