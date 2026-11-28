// Coordinator reproduction of the reviewed v0.16.2 conditions, not a fourth review.
// These assertions intentionally reproduce defects in the frozen build; they are
// not intended-behavior regression tests and will need revisiting after fixes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { EXAMPLE_GROUPS } from '../../../extension/core/examples.js';
import { review } from '../../../extension/core/review.js';
import { analyzePrompt } from '../../../extension/core/analyze.js';
import { composePrompt } from '../../../extension/core/compose.js';
import { RevisionSession } from '../../../extension/core/revision-session.js';
import { comparisonSignature } from '../../../extension/core/workflow.js';
import { buildPromptDetails } from '../../../extension/core/prompt-builder.js';
import { explainRevision } from '../../../extension/core/explain.js';

const snapshot = JSON.parse(await fs.readFile(new URL('../../../extension/data/reference.json', import.meta.url), 'utf8'));
const examples = EXAMPLE_GROUPS.flatMap(group => group.examples);
const get = id => examples.find(item => item.id === id);
const results = [];

const summary = review({ prompt: get('writing-summary').prompt }, snapshot);
const corrected = review({ prompt: get('writing-summary').prompt, taskOverride: 'summarization' }, snapshot);
assert.equal(summary.interpretation.taskId, 'debugging');
assert.equal(summary.interpretation.metric, 'coding');
assert.equal(summary.ranking.length, 3);
assert.equal(corrected.interpretation.taskId, 'summarization');
assert.equal(corrected.ranking.length, 0);
results.push({ findingIds: ['A-01', 'C-01'], reproduced: true, method: 'pure review function plus source/render trace',
  actualTask: summary.interpretation.taskId, expectedTask: 'summarization', actualMetric: summary.interpretation.metric,
  actualRankedCandidates: summary.ranking.length, correctedRankedCandidates: corrected.ranking.length,
  note: 'No model was run. Correcting the task is an existing recovery, not a fix applied here.' });

const screen = new RevisionSession();
const screenInput = { prompt: get('design-user-flow').prompt };
const screenCandidate = screen.generate(screenInput);
assert.ok(screenCandidate.text.includes('Return one self-contained, ready-to-copy prompt'));
assert.equal(screen.canUse(screenInput), true);
results.push({ findingIds: ['C-02'], reproduced: true, method: 'RevisionSession and composer',
  appendedUnexpectedPromptWritingInstruction: true, acceptedByCurrentPreviewValidation: true,
  expectedDeliverable: 'screen design and flow description', sourceRetained: screenCandidate.text.includes(screenInput.prompt),
  note: 'The extra Output instruction changes the requested deliverable; no downstream assistant response was produced.' });

const debug = 'Help me debug this JavaScript function.\n\nInput: [1, 2, 3]\nExpected behavior: total([1, 2, 3]) should return 6.\nActual behavior: total([1, 2, 3]) returns NaN.\n\n```javascript\nfunction total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}\n```';
const before = { prompt: debug, context: '', goal: '', suggestions: [] };
const details = buildPromptDetails({ selected: ['constraints'], values: { constraints: 'Give hints only. Let me find my own solution.' } });
const after = { prompt: debug, ...details };
const reviewBefore = review({ prompt: debug, analysisInput: before }, snapshot);
const reviewAfter = review({ prompt: debug, analysisInput: after }, snapshot);
assert.equal(comparisonSignature(before), comparisonSignature(after));
assert.equal(reviewAfter.analysis.learningIntent.helpMode, 'hints_only');
assert.ok(reviewAfter.limitations.some(item => item.includes('not a tutoring-quality')));
assert.ok(!reviewBefore.limitations.some(item => item.includes('not a tutoring-quality')));
results.push({ findingIds: ['A-02'], reproduced: true, method: 'signature, builder and review functions plus stale-notice source trace',
  selectedInstructionsChanged: true, comparisonSignaturesEqual: true,
  beforeHelpMode: reviewBefore.analysis.learningIntent.helpMode, afterHelpMode: reviewAfter.analysis.learningIntent.helpMode,
  newTutoringLimitationOnExplicitReview: true,
  note: 'The defect is stale provenance/limitations, not proof that the numerical ordering should change.' });

const question = 'What should the recipient do, and with what subject or material?';
const kept = { prompt: 'help', answers: [{ questionId: 'api-1-0', question, answer: 'Explain photosynthesis.' }] };
const task = { prompt: 'help', answers: [{ questionId: 'task', question, answer: 'Explain photosynthesis.', answerRole: 'task' }] };
const keptAnalysis = analyzePrompt(kept, snapshot), taskAnalysis = analyzePrompt(task, snapshot);
assert.equal(keptAnalysis.readiness.status, 'clarify');
assert.equal(composePrompt(kept).validation.requiresClarification, true);
assert.notEqual(taskAnalysis.readiness.status, 'clarify');
assert.equal(composePrompt(task).validation.requiresClarification, false);
results.push({ findingIds: ['B-01'], reproduced: true, method: 'analysis/composition with the kept-answer shape traced in the actual API callback',
  apiTaggedAnswerReadiness: keptAnalysis.readiness.status, localTaskAnswerReadiness: taskAnalysis.readiness.status,
  actualLiveApiResponse: 'not tested; scenario uses a fictional matching task question',
  note: 'Relevant only when API feedback asks that task question. Unrelated answers must continue not to supply an invented task.' });

const wording = new RevisionSession();
wording.generate({ prompt: 'Explain photosynthesis.' });
wording.editCandidate('Explain photosynthesis using two short analogies.');
const explanation = explainRevision(wording.candidate, wording.candidate.text);
assert.ok(explanation.paragraphs.some(item => item.includes('It did not call an AI service')));
assert.ok(explanation.facts.some(item => JSON.stringify(item).includes('the current preview contains your edits')));
results.push({ findingIds: ['B-02'], reproduced: true, method: 'revision/explanation functions plus actual API onRewrite/input-handler source trace',
  explanationStillDeniesAiServiceUse: true, changedPreviewAttributedToUserEdits: true,
  actualLiveApiResponse: 'not tested; callback path accepts the same fictional text shape',
  note: 'Initial local Build is historically local. Current explanation lacks qualification after explicitly applied API wording.' });

const record = { build: '0.16.2', commit: '94d97fa205099b1acc9d9aa43a75458656046c53',
  role: 'Coordinator verification only; adds zero reviewer votes', exampleCount: examples.length,
  results, applicationChanged: false, browserObserved: false, liveModelsOrProvidersUsed: false };
await fs.writeFile(new URL('./coordinator-verification.json', import.meta.url), JSON.stringify(record, null, 2) + '\n');
process.stdout.write(`Reproduced ${results.length} distinct reviewed conditions from ${results.flatMap(item => item.findingIds).length} raw findings; no application changes or live requests.\n`);
