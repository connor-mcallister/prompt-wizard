import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { review } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { explainReview, explainCandidate, explainAnalysis, explainRevision, explainSource, configurationFacts, evidenceDescription, displayDate } from '../extension/core/explain.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const debugging = 'Find the bug in this function and suggest the smallest change that fixes it.\n\nfunction total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}';
const learner = `${debugging}\n\nContext:\nThis is schoolwork. I need to come up with my own solutions and answers.\n\nDesired outcome:\nFocus on finding the bug only, but do not explain how to fix it.`;

function visibleText(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  if (Array.isArray(value)) return value.map(visibleText).join('\n');
  return Object.entries(value).filter(([key]) => !['url', 'locator'].includes(key)).map(([, item]) => visibleText(item)).join('\n');
}
function factValue(view, label) { return view.facts.find(item => item.label === label)?.value; }

test('readable comparison explains the actual coding values, weights, ties and provisional words', () => {
  const r = review({ prompt: debugging, preset: { name: 'Coding help', version: 2, temporaryChanges: true } }, snapshot);
  const view = explainReview(r, snapshot);
  assert.equal(factValue(view.overview, 'Task used'), r.interpretation.summary);
  assert.equal(factValue(view.overview.sections[0], 'Preset used for this review'), 'Coding help');
  assert.match(factValue(view.overview.sections[0], 'Settings saved or temporary'), /Temporary changes/);
  assert.deepEqual(view.comparison.table.rows, [['coding', '1', 'Use the original value without rescaling']]);
  assert.equal(view.candidates.length, r.audit.calculations.length);
  const winner = view.candidates.find(item => item.title === r.ranking[0].name);
  assert.equal(factValue(winner, 'Benchmark result'), '97.7 points out of 100');
  assert.ok(winner.paragraphs.some(text => text.includes('97.7 points × weight 1') && text.includes('total weight of 1')));
  assert.equal(factValue(winner, 'Source date'), 'October 25, 2026');
  const tied = view.candidates.filter(item => factValue(item, 'Shortlist position') === 'Joint position 2');
  assert.equal(tied.length, 2);
  assert.ok(tied.every(item => item.paragraphs.some(text => text.includes('Alphabetical display order does not break the tie'))));
  assert.match(visibleText(view.comparison), /not automatically receive the strongest/);
  assert.match(visibleText(view.comparison), /not been calibrated as success probabilities/);
  assert.deepEqual(view.comparison.sections[0].table.rows[0], ['Very strong fit', '85 or more points']);
});

test('unsupported tasks remain explained as missing evidence rather than a zero or low fit', () => {
  const r = review({ prompt: 'Keep my writing voice while shortening this reflection.' }, snapshot);
  const view = explainReview(r, snapshot);
  assert.equal(view.candidates.length, 0);
  assert.equal(view.comparison.table, null);
  assert.match(visibleText(view.comparison), /no numerical fit assessment/i);
  assert.match(visibleText(view.comparison), /not a zero or a Limited fit/);
  assert.equal(view.comparison.sections.some(item => item.title === 'What the fit words mean'), false, 'Do not show unused fit-label thresholds');
  assert.equal(view.sources.length, 0);
  assert.equal(view.filters.table.rows.length, r.unranked.length);
  assert.ok(view.filters.table.rows.every(row => row[1] === 'Not enough matching evidence'));
  assert.match(visibleText(view.comparison), /not a step you forgot/);
  assert.match(visibleText(view.filters), /20 included model versions remain unranked/);
  assert.match(visibleText(view.filters), /Continue with prompt feedback or your current model/);
  assert.doesNotMatch(visibleText(view.filters), /No additional settings-based exclusions or missing required results/);
});

test('actual exclusion and unavailable-free-access filters receive readable reasons', () => {
  const excluded = review({ prompt: debugging, preferences: { excludedFamilies: ['Claude'] } }, snapshot);
  const view = explainReview(excluded, snapshot);
  assert.ok(view.filters.table.rows.some(row => row[0].startsWith('Claude') && row[2] === 'You excluded this family or model'));
  assert.equal(view.filters.table.rows.length, excluded.audit.filters.filter(row => !row.included).length);
  const free = explainReview(review({ prompt: debugging, preferences: { requireVerifiedFree: true, priority: 'cost' } }, snapshot), snapshot);
  assert.equal(free.candidates.length, 0);
  assert.ok(free.filters.table.rows.every(row => row[2] === 'Free consumer access has not been verified'));
  assert.match(visibleText(free.overview), /comparable costs are unavailable/);
});

test('readable sources retain native dates, source roles and accurate coverage counts', () => {
  const live = explainSource(snapshot.sources.find(source => source.id === 'livebench-2026-10-25'), snapshot);
  assert.equal(factValue(live, 'Published or assessed'), 'October 25, 2026');
  assert.equal(factValue(live, 'Included in this package'), '140 task-category results');
  assert.match(visibleText(live), /preserves that discrepancy/);
  const arena = explainSource(snapshot.sources.find(source => source.id === 'arena-2026-11-11'), snapshot);
  assert.equal(factValue(arena, 'Included in this package'), '54 comparison results');
  assert.match(visibleText(arena), /not added to the main score/);
  const disclosure = explainSource(snapshot.sources.find(source => source.id === 'fmti-2025-12'), snapshot);
  assert.equal(factValue(disclosure, 'Published or assessed'), 'December 2025');
  assert.match(factValue(disclosure, 'Included in this package'), /100 guideline or assessment definitions; 1,300 historical disclosure entries/);
  assert.match(visibleText(disclosure), /not current model safety/);
  assert.match(visibleText(disclosure), /unlisted developer is unassessed/);
  const aa = explainSource(snapshot.sources.find(source => source.id === 'artificial-analysis-method'), snapshot);
  assert.match(visibleText(aa), /No model scores, costs or response speeds/);
  assert.equal(aa.facts.some(item => item.label === 'Included in this package'), false);
});

test('analysis explains concrete wording and the related actual criterion without a machine-status dump', () => {
  const r = review({ prompt: learner }, snapshot);
  const view = explainAnalysis({ origin: 'Review my prompt', input: r.analysis.input, analysis: r.analysis }, snapshot);
  const conflict = view.sections.find(item => item.title === 'The prompt asks for both limited help and a fix');
  assert.ok(conflict);
  assert.equal(factValue(conflict, 'Status'), 'Needs your decision');
  assert.ok(conflict.sections.some(item => item.title === 'The wording that led to this flag' && item.facts.some(f => f.value.includes('smallest change'))));
  const rubric = conflict.sections.find(item => item.title === 'Uncertain intent');
  assert.ok(rubric.paragraphs.some(text => text.includes('uncertainty about users')));
  assert.equal(factValue(rubric, 'Reference in the workbook'), 'HV-02');
  assert.equal(rubric.sections[0].locator.range, 'B18:G18');
  assert.deepEqual(rubric.sections[0].paragraphs, [], 'The renderer should show the source location once');
  assert.match(visibleText(view), /not official grades/);
  assert.doesNotMatch(visibleText(view), /needs_attention|no_conflict_found|local_rule_analysis|not_tested|sourceId|criterionRefs/);
});

test('revision explanation preserves actual before/after changes and differentiates manual edits and unresolved help', () => {
  const unresolved = composePrompt({ prompt: learner });
  assert.equal(factValue(explainRevision(unresolved), 'Conflicting help instructions'), 'Still present; resolve them before Use or Copy');
  const resolved = composePrompt({ prompt: learner, resolution: { helpLevel: 'diagnosis_only' }, context: 'Keep the given code unchanged.' });
  const view = explainRevision(resolved, `${resolved.text}\n\nMy manually edited final line.`);
  assert.equal(factValue(view, 'Chosen help level'), 'Feedback only; do not complete the task');
  assert.match(factValue(view, 'Changed after the initial build'), /^Yes/);
  assert.ok(view.sections.some(item => item.facts.some(f => f.label === 'Before') && item.facts.some(f => f.label === 'In the proposal')));
  assert.ok(view.sections.some(item => item.title === 'The starting draft' && item.paragraphs[0] === learner));
  assert.doesNotMatch(visibleText(view), /diagnosis_only|local_template|inputRecord|requiresResolution/);
});

test('initial local preview explanation scopes its no-service statement to the Build step', () => {
  const session = new RevisionSession();
  const input = { prompt: 'Explain photosynthesis in two sentences.' };
  const candidate = session.generate(input);
  const before = structuredClone(session.capture());
  const view = explainRevision(candidate, candidate.text);
  assert.equal(view.title, 'How the initial preview was built');
  assert.equal(factValue(view, 'Changed after the initial build'), 'No');
  assert.match(view.paragraphs[0], /initial Build.*local rules/);
  assert.match(view.paragraphs[0], /That step did not call an AI service/);
  assert.match(view.paragraphs[1], /manual edits or optional AI wording/);
  assert.match(view.paragraphs[1], /recorded inputs and changes below describe the initial build/);
  assert.deepEqual(session.capture(), before, 'Explaining the preview must not change the candidate or its validation');
  assert.equal(session.canUse(input), true);
});

for (const [origin, wording] of [
  ['manual edit', 'Explain photosynthesis in three sentences for a beginner.'],
  ['fictional API wording', 'Describe how plants turn light into stored energy. Use two concise sentences.'],
]) test(`${origin} gets neutral changed-preview explanation without invented origin`, () => {
  const session = new RevisionSession();
  const input = { prompt: 'Explain photosynthesis in two sentences.' };
  const initial = session.generate(input).text;
  // Explicit API apply uses this same candidate-edit route after accepting a
  // proposed reply. This fixture supplies fictional text and makes no request.
  const candidate = session.editCandidate(wording);
  const before = structuredClone(session.capture());
  const view = explainRevision(candidate, candidate.text);
  assert.equal(factValue(view, 'Changed after the initial build'), 'Yes; the current preview differs from the initial build');
  assert.match(view.paragraphs[0], /initial Build[\s\S]*That step did not call an AI service/);
  assert.match(view.paragraphs[1], /may differ from the current preview/);
  assert.doesNotMatch(visibleText(view), /contains your edits|Edited after generation|It did not call an AI service/);
  assert.notEqual(candidate.text, initial);
  assert.equal(candidate.record.text, initial, 'The initial build record must remain available');
  assert.deepEqual(session.capture(), before);
  assert.equal(session.canUse(input), true);
  assert.equal(session.consume(input), wording, 'The explanation must not alter the accepted preview');
});

test('missing values stay distinct from true zero; scalar and array inputs are safe', () => {
  assert.equal(displayDate(null), 'Date not reported');
  assert.equal(displayDate('1999'), '1999');
  assert.equal(evidenceDescription('not_assessed'), 'Not assessed');
  assert.equal(evidenceDescription('a_future_machine_status'), 'Not assessed');
  assert.deepEqual(configurationFacts(null), [{ label: 'Recorded settings', value: 'Not specified' }]);
  const model = { id: 'zero', name: 'Zero result', family: 'Example', configuration: { effort: 'low' } };
  const data = { models: [model], performance: [{ id: 'record', modelId: 'zero', metric: 'coding', value: 0, unit: '0-100', sourceId: 'livebench-2026-10-25', snapshotDate: '2026-10-25', configuration: model.configuration, evidenceStatus: 'published_result' }] };
  const zero = explainReview(review({ prompt: 'Debug this function.' }, data), data);
  assert.equal(factValue(zero.candidates[0], 'Benchmark result'), '0 points out of 100');
  assert.equal(factValue(zero.candidates[0], 'Fit wording'), 'Limited fit');
  const asArray = explainAnalysis({ analysis: { input: { context: ['A fact', 'Another fact'] }, checks: [] } }, {});
  assert.deepEqual(asArray.sections.find(item => item.title === 'Context included in the check').paragraphs, ['A fact', 'Another fact']);
  assert.doesNotThrow(() => explainReview());
  assert.doesNotThrow(() => explainSource());
  assert.equal(factValue(explainRevision(), 'Conflicting help instructions'), 'No check result recorded');
});

test('a single exact candidate can be explained without a review-wrapper lookup', () => {
  const r = review({ prompt: debugging }, snapshot);
  const item = r.ranking[0];
  const view = explainCandidate(item, snapshot);
  assert.equal(view.title, item.name);
  assert.equal(factValue(view, 'Exact model'), item.name);
  assert.equal(factValue(view, 'Source date'), 'October 25, 2026');
  assert.equal(view.sections[0].sections[0].locator.file, '01_Performance_Benchmarks.xlsx');
  assert.deepEqual(view.sections[0].sections[0].paragraphs, []);
  assert.doesNotThrow(() => explainCandidate(null));
});

test('shortlist explanation accounts for each family and retains exact whole-version results', () => {
  const r = review({ prompt: debugging }, snapshot), before = structuredClone(r);
  const view = explainReview(r, snapshot);
  const selection = view.comparison.sections.find(part => part.title === 'Why these families appear in the shortlist');
  assert.ok(selection);
  assert.match(visibleText(selection), /highest-scoring whole version/);
  assert.match(visibleText(selection), /top three families/);
  assert.match(visibleText(selection), /keeping equal-scoring ties at the cutoff/);
  assert.equal(factValue(selection, 'Exact versions compared'), String(r.audit.calculations.length));
  assert.equal(selection.table.rows.length, r.allFamilyResults.length);
  for (const candidate of r.allFamilyResults) {
    const row = selection.table.rows.find(item => item[0] === candidate.family);
    assert.equal(row[1], candidate.name);
    assert.equal(row[2], `${candidate.score} points out of 100`);
    assert.equal(row[3].startsWith('Yes'), r.ranking.some(item => item.modelId === candidate.modelId));
  }
  assert.ok(selection.table.rows.some(row => row[3] === 'No — below the shortlist cutoff'));
  assert.deepEqual(r, before, 'Presentation must not change scoring or ranking');
  const filtered = review({ prompt: debugging, preferences: { excludedFamilies: ['Claude'] } }, snapshot);
  const filteredSelection = explainReview(filtered, snapshot).comparison.sections.find(part => part.title === selection.title);
  assert.ok(filteredSelection.table.rows.every(row => row[0] !== 'Claude'));
});

test('card detail retains real shortlist ties and does not infer them from excluded models', () => {
  const r = review({ prompt: debugging }, snapshot);
  const tied = r.ranking.find(item => item.family === 'DeepSeek');
  const view = explainCandidate(tied, snapshot, r.ranking);
  assert.equal(factValue(view, 'Shortlist position'), 'Joint position 2');
  assert.match(visibleText(view), /shares a position with GPT/);
  const filtered = review({ prompt: debugging, preferences: { excludedFamilies: ['GPT / OpenAI'] } }, snapshot);
  const single = filtered.ranking.find(item => item.family === 'DeepSeek');
  const untied = explainCandidate(single, snapshot, filtered.ranking);
  assert.equal(factValue(untied, 'Shortlist position'), `Position ${single.rank}`);
  assert.ok(!visibleText(untied).includes('shares a position with GPT'));
});

test('a missing record is represented once even when both missing evidence and unranked views reference it', () => {
  const data = structuredClone(snapshot);
  const row = data.performance.find(item => item.metric === 'coding');
  row.value = null;
  const r = review({ prompt: debugging }, data);
  assert.equal(r.audit.missingEvidence.length, 1);
  assert.equal(r.unranked.length, 1);
  const view = explainReview(r, data);
  assert.equal(view.filters.table.rows.length, 1);
  assert.equal(view.filters.table.rows[0][0], r.unranked[0].name);
  const normal = explainReview(review({ prompt: debugging }, snapshot), snapshot);
  assert.equal(normal.filters.table, null, 'Do not render an empty exclusions table when all included evidence matches');
});

test('writing help explanations retain the selected boundary without introducing debugging language', () => {
  for (const [helpLevel, wording] of [['diagnosis_only', 'Feedback only; do not complete the task'], ['full_solution', 'Allow a complete answer']]) {
    const record = composePrompt({ prompt: 'Help me improve the structure of my essay.', resolution: { helpLevel } });
    const revision = explainRevision(record);
    const analysis = explainAnalysis({ analysis: { learningIntent: { helpMode: helpLevel } } });
    assert.equal(factValue(revision, 'Chosen help level'), wording);
    assert.equal(factValue(analysis, 'How much help you asked for'), wording);
    assert.doesNotMatch(wording, /bug|code|fix|repair/i);
  }
});
