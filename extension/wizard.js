import { review, promptHelp, interpretTask, TASKS, DEFAULT_PREFERENCES, sanitizePreferences } from './core/review.js';
import { RevisionSession } from './core/revision-session.js';
import { analyzePrompt } from './core/analyze.js';
import { TASK_GROUPS, groupForTask, tasksForGroup, initialTaskForGroup, pagePresets } from './core/choices.js';
import { explainReview, explainAnalysis, explainRevision, explainSource, explainCandidate, explainCriteriaCoverage } from './core/explain.js';
import { renderSection } from './ui/readable.js';
import { comparisonSignature, newDraftWorkspace, hasSessionWork } from './core/workflow.js';
import { buildRefinementView } from './core/refinement-view.js';
import { renderRefinementCard, mergeSuggestionState } from './ui/refinement.js';
import { explainPreviewState } from './core/preview-state.js';
import { responseReviewGuidance } from './core/addons.js';
import { guidedCardState, adjacentPointId, explainJourney } from './core/guidance.js';
import { showGuidedPoint, revealAndFocus } from './ui/guided.js';
import { sanitizePromptBuilder, buildPromptDetails } from './core/prompt-builder.js';
import { renderPromptBuilder } from './ui/prompt-builder.js';
import { describeNextAdditions, describeBuiltAdditions } from './core/selection-summary.js';
import { createToolsDialog } from './ui/tools.js';
import { applyGuidanceLevel, normalizeGuidanceLevel } from './ui/experience.js';
import { EXAMPLE_GROUPS } from './core/examples.js';
import { proposeConflictEdit } from './core/conflict-guidance.js';
import { composePrompt } from './core/compose.js';
import { createTaskClassifier, planSuggestion } from './core/classifier.js';
import { loadLocalEmbedder, resetLocalEmbedder } from './core/embedder.js';
import { loadLocalGenerator, resetLocalGenerator } from './core/generator.js';
import { requestRewrite, MAX_REWRITE_INPUT_CHARS } from './core/rewriter.js';
import { browserModels, MODEL_CATALOG } from './core/browser-models.js';
import { getLocalModelStatus } from './core/runtime.js';
import { createModelSetup } from './ui/model-setup.js';
import { createNativeCompanion } from './core/native-companion.js';
import { createApiAssistance } from './ui/api-assistance.js';
import { createTutorial } from './ui/tutorial.js';
import { PreviewRebuildGuard } from './core/preview-rebuild.js';
import { createBrowserHandoff } from './ui/browser-handoff.js';
import { createSiteReminderSettings } from './ui/site-reminder.js';

const $ = id => document.getElementById(id);
const clone = x => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const KEY = 'aiLibrarianPresetsV1';
const PREVIEW = !globalThis.chrome?.runtime?.id;
let snapshot, result = null, original = null, history = [], revision = 0, generation = 0;
let capturedContext = null, taskCorrection = null, selectedId = 'balanced', presets = [], defaultId = 'balanced';
let pendingDialog = null;
let previewRebuildGuard = null;
let analysisRecord = null;
let reviewedAnalysisInput = null;
let reviewedComparison = null;
let activeQuestions = [];
let activeSuggestions = [];
let skippedQuestionIds = [];
let refinementCards = [];
let currentPointId = null;
let promptBuilderState = sanitizePromptBuilder();
const revisionSession = new RevisionSession();
let previewConflictKey = '';
let toolsReturnTarget = null;
let guidanceLevel = 'beginner';
let exampleChoice = null, returnExampleFocus = true;
let apiAssistance = null, apiSelectedInstructions = [];
let localModelSetup = null;
let browserHandoff = null;
let activeProblem = null, returnProblemFocus = true;
const tools = createToolsDialog({ dialog: $('optional-tools-dialog'), menu: $('tools-menu'), title: $('optional-tools-title'),
  back: $('tools-back'), closeButton: $('close-tools'), panes: [...document.querySelectorAll('[data-tool-pane]')],
  buttons: [...document.querySelectorAll('[data-tool]')], returnFallback: $('optional-tools-button') });

function openTools(pane = null, opener = null) {
  toolsReturnTarget = opener ?? document.activeElement;
  tools.open(pane, toolsReturnTarget);
  if (pane === 'details') $('prompt-options-host').querySelector('button')?.focus();
}

function updateGuidanceLevel() {
  guidanceLevel = normalizeGuidanceLevel($('guidance-level').value);
  document.body.classList.remove('show-all-tools');
  $('guidance-description').textContent = guidanceLevel === 'beginner' ? 'A clear next step. Open Why whenever you want more.'
    : guidanceLevel === 'intermediate' ? 'A short explanation and the wording behind each point.' : 'Full explanations and reference details. You stay in control.';
  applyGuidanceLevel(document.body, guidanceLevel);
}

function renderExampleChoices() {
  const group = EXAMPLE_GROUPS.find(item => item.id === $('example-category').value) ?? EXAMPLE_GROUPS[0];
  $('example-choices').replaceChildren();
  for (const example of group.examples) {
    const button = node('button', example.title, 'secondary example-choice'); button.type = 'button';
    button.addEventListener('click', () => selectExample(example)); $('example-choices').append(button);
  }
  selectExample(group.examples[0]);
}
function setExamplePreview(visible = false) {
  const show = Boolean(visible && exampleChoice);
  $('example-preview').hidden = !show;
  $('example-preview').textContent = show ? exampleChoice.prompt : '';
  $('example-preview-toggle').textContent = show ? 'Hide preview' : 'Show preview';
  $('example-preview-toggle').setAttribute('aria-expanded', String(show));
}
function selectExample(example) {
  exampleChoice = example;
  $('example-feature').textContent = example.feature;
  $('example-learning').textContent = example.whatToTry;
  $('example-notice').textContent = example.whatToNotice;
  setExamplePreview(false);
  for (const [index, button] of [...$('example-choices').children].entries()) {
    const group = EXAMPLE_GROUPS.find(item => item.id === $('example-category').value) ?? EXAMPLE_GROUPS[0];
    button.setAttribute('aria-pressed', String(group.examples[index]?.id === example.id));
  }
}
function enableProblemResolution() {
  const id = activeProblem?.finding?.id;
  $('problem-resolution').hidden = !['help-boundary-conflict', 'length-conflict'].includes(id);
  $('problem-help-choices').hidden = id !== 'help-boundary-conflict';
  $('problem-length-choice').hidden = id !== 'length-conflict';
  if (id === 'rewrite-scope-conflict') $('problem-state').textContent = 'Decide whether to keep the existing wording or allow a rewrite, then edit the competing instruction below.';
}
function clearProblem() {
  returnProblemFocus = false;
  if ($('problem-dialog').open) $('problem-dialog').close();
  activeProblem = null; $('problem-quotes').replaceChildren(); $('problem-summary').textContent = ''; $('problem-state').textContent = ''; $('problem-next').textContent = ''; $('problem-word-limit').value = '';
}
function showProblem(card = {}, source = 'draft', guide = false) {
  tools.close(false);
  const current = source === 'preview' ? { prompt: revisionSession.candidate?.text ?? '' } : analysisInput();
  const ids = [card.finding?.id, ...(card.relatedFindings ?? []).map(item => item.id)].filter(Boolean);
  const analysis = analyzePrompt(current, snapshot);
  const finding = analysis.findings.find(item => ids.includes(item.id))
    ?? (!ids.length ? analysis.findings.find(item => /conflict$/.test(item.id)) : null);
  activeProblem = { finding, source, opener: document.activeElement };
  document.querySelector('[data-resolution="diagnosis_only"]').textContent = analysis.taskDepth?.profiles?.some(profile => profile.id === 'debugging') ? 'Find the problem only' : 'Feedback only';
  $('problem-title').textContent = finding?.title ?? 'This point has changed';
  $('problem-summary').textContent = finding?.explanation ?? 'These local checks no longer find that issue in your current inputs. Build a new preview to use the updated details.';
  $('problem-next').textContent = finding?.action ?? '';
  $('problem-state').textContent = source === 'preview' ? revisionSession.isStale(compositionInput()) ? 'This is the current preview text from earlier inputs. Rebuild before requesting a guided change.' : 'These excerpts come from the current editable preview.' : 'These excerpts were checked against your current draft and added details.';
  $('problem-quotes').replaceChildren();
  const seen = new Set();
  for (const item of finding?.evidence ?? []) {
    if (!item.text || seen.has(item.text)) continue;
    seen.add(item.text);
    const part = node('div', null, 'problem-excerpt'); part.append(node('p', item.section ?? 'Your prompt', 'helper small'), node('blockquote', item.text));
    const edit = node('button', 'Edit this part', 'text-button'); edit.type = 'button'; edit.addEventListener('click', () => editProblemWording(item)); part.append(edit); $('problem-quotes').append(part);
  }
  $('problem-resolution').hidden = true;
  $('problem-edit').hidden = !finding;
  $('problem-guide').hidden = !finding || !['help-boundary-conflict', 'length-conflict'].includes(finding.id);
  if (guide) enableProblemResolution();
  returnProblemFocus = true;
  if (!$('problem-dialog').open) $('problem-dialog').showModal();
  $('problem-title').tabIndex = -1; $('problem-title').focus();
}
function editProblemWording(evidence = activeProblem?.finding?.evidence?.[0]) {
  if (!activeProblem) return;
  let target = activeProblem.source === 'preview' ? $('revised-prompt') : null;
  const candidates = activeProblem.source === 'draft' ? [
    ...(evidence?.origin === 'answer' && evidence.questionId ? [$(`question-${evidence.questionId}`)] : []),
    ...(evidence?.origin === 'context' ? [$('revision-context')] : []),
    ...(evidence?.origin === 'goal' ? [$('revision-goal')] : []),
    $('prompt'), $('revision-goal'), $('revision-context'),
    ...document.querySelectorAll('[data-question-id] textarea'),
    ...document.querySelectorAll('#suggestions textarea, #suggestions-more textarea, #prompt-options-host textarea, #saved-ai-instructions textarea'),
  ].filter(Boolean) : [];
  if (!target) target = candidates.find(field => evidence?.text && field.value?.includes(evidence.text)) ?? $('prompt');
  returnProblemFocus = false; $('problem-dialog').close();
  if (target.closest('#prompt-options-host')) {
    openTools('details', $('open-prompt-builder'));
    const region = target.closest('.builder-option-details');
    if (region) $(`builder-choice-${region.id.replace('builder-fields-', '')}`)?.click();
    revealAndFocus(target);
  } else goTo(target.id === 'revised-prompt' ? 'revision-preview' : target.id === 'prompt' ? 'draft' : 'review-area', target.id);
  if (typeof target.setSelectionRange === 'function' && evidence?.text) {
    const exact = target.value.slice(evidence.start, evidence.end) === evidence.text ? evidence.start : target.value.indexOf(evidence.text);
    if (exact >= 0) target.setSelectionRange(exact, exact + evidence.text.length);
  }
}
function resolveProblem(choice, rebuildApprovedFor = null) {
  const problem = activeProblem;
  if (!problem?.finding) return;
  if (problem.source === 'preview' && revisionSession.isStale(compositionInput())) { $('problem-state').textContent = 'Your inputs changed. Close this panel and build the preview again first.'; return; }
  const editedCandidate = revisionSession.candidate;
  if (problem.source === 'draft' && editedCandidate && editedCandidate.text !== editedCandidate.record?.text && rebuildApprovedFor !== editedCandidate) {
    requestPreviewRebuild(approved => { if (activeProblem === problem) resolveProblem(choice, approved); });
    return;
  }
  const before = captureWorkspace();
  let candidate;
  if (problem.source === 'draft') {
    if (problem.finding.id === 'help-boundary-conflict') $('help-level').value = choice;
    returnProblemFocus = false; $('problem-dialog').close();
    candidate = generateRevision({ rebuildApprovedFor });
    if (!candidate) return;
    history[history.length - 1] = before;
  } else candidate = revisionSession.candidate;
  if (!candidate) return;
  const base = problem.source === 'preview' && problem.finding.id === 'help-boundary-conflict'
    ? composePrompt({ prompt: candidate.text, resolution: { helpLevel: choice } }) : null;
  const baseline = base?.text ?? candidate.text;
  const alreadyResolved = !analyzePrompt({ prompt: baseline }, snapshot).findings.some(item => item.id === problem.finding.id);
  const proposal = alreadyResolved ? { supported: true, text: baseline, changes: base?.changes ?? [] }
    : proposeConflictEdit({ text: baseline, kind: problem.finding.id, choice });
  if (!proposal.supported) {
    if (problem.source === 'preview') { $('problem-state').textContent = proposal.message; return; }
    status('Your help choice is recorded. Custom conflicting wording still needs a manual edit in the preview.', true);
    goTo('revision-preview', 'revised-prompt'); return;
  }
  if (problem.source === 'preview') { rememberWizardChange(before); returnProblemFocus = false; $('problem-dialog').close(); }
  revisionSession.editCandidate(proposal.text);
  candidate.record.changes.push(...proposal.changes.map(change => ({ ...change, purpose: 'Preview your conflict choice' })));
  showCandidate(); status('Your choice is in the editable preview. Check it before Use or Copy; your draft is unchanged.');
  goTo('revision-preview', 'revision-heading');
}

function compositionInput() {
  const details = buildPromptDetails(promptBuilderState);
  return {
    prompt: $('prompt').value,
    context: details.context,
    goal: details.goal,
    resolution: { helpLevel: $('help-level').value },
    // A task category describes the review; the separate goal field supplies an
    // actual desired outcome. Never turn a category label into a new request.
    task: taskCorrection ? { taskId: taskCorrection.id, label: taskCorrection.description, corrected: true } : null,
    suggestions: [...document.querySelectorAll('[data-suggestion]:checked')].map(box => ({
      id: box.dataset.suggestion,
      purpose: activeSuggestions.find(s => s.id === box.dataset.suggestion)?.purpose ?? 'Selected instruction',
      text: $(`text-${box.dataset.suggestion}`).value,
    })).concat(details.suggestions, apiSelectedInstructions.filter(item => item.selected !== false)),
  };
}
function updateRevisionState() {
  apiAssistance?.invalidateIfChanged();
  const selectedBoxes = [...document.querySelectorAll('[data-suggestion]:checked')];
  const selectedCount = selectedBoxes.filter(box => $(`text-${box.dataset.suggestion}`).value.trim()).length;
  const emptyCount = selectedBoxes.length - selectedCount;
  $('extras-selection-count').textContent = selectedBoxes.length ? `· ${selectedCount} ready${emptyCount ? ` · ${emptyCount} empty` : ''}` : '';
  const candidate = revisionSession.candidate;
  $('revision-preview').hidden = !candidate;
  const outdated = !!candidate && revisionSession.isStale(compositionInput());
  const nextAdditions = describeNextAdditions(promptBuilderState, compositionInput().suggestions);
  $('selected-details-summary').textContent = nextAdditions.text;
  $('selected-details-summary').hidden = !nextAdditions.text;
  const builtAdditions = describeBuiltAdditions(candidate, { stale: outdated });
  $('revision-additions-summary').textContent = builtAdditions;
  $('revision-additions-summary').hidden = !builtAdditions;
  const previewState = explainPreviewState(candidate, { stale: outdated });
  $('revision-stale').hidden = !outdated;
  $('back-to-answers').textContent = outdated ? 'Refine and rebuild' : 'Back to answers';
  const usable = !!candidate && revisionSession.canUse(compositionInput());
  $('revision-conflict').hidden = previewState.reason !== 'conflict';
  $('revision-clarification').hidden = previewState.reason !== 'clarification';
  $('revision-clarification').textContent = previewState.reason === 'clarification' ? previewState.summary : '';
  const nextConflictKey = JSON.stringify(previewState.conflicts);
  if (nextConflictKey !== previewConflictKey) {
    previewConflictKey = nextConflictKey;
    $('revision-conflict-details').replaceChildren();
    for (const conflict of previewState.conflicts) {
      for (const [label, quotes] of [['Limits the help:', conflict.restrictions], ['Also asks for:', conflict.requests]]) if (quotes.length) {
        $('revision-conflict-details').append(node('strong', label));
        for (const quote of quotes) $('revision-conflict-details').append(node('blockquote', quote));
      }
    }
  }
  const conflictSummary = previewState.reason === 'conflict' ? previewState.summary : '';
  if ($('revision-conflict-summary').textContent !== conflictSummary) $('revision-conflict-summary').textContent = conflictSummary;
  $('use-revision').disabled = !usable;
  $('copy-revision').disabled = !usable;
  browserHandoff?.sync();
  const availability = candidate ? previewState.summary : '';
  if ($('revision-availability').textContent !== availability) $('revision-availability').textContent = availability;
  if (analysisRecord) $('analysis-stale').hidden = analysisRecord.signature === analysisSignature();
  refreshModelProposals();
  refreshComparisonState();
  refreshJourney(previewState);
  refreshTechnicalData();
}
function refreshJourney(previewState = explainPreviewState(revisionSession.candidate, { stale: !!revisionSession.candidate && revisionSession.isStale(compositionInput()) })) {
  const candidate = Boolean(result && revisionSession.candidate);
  const guidance = explainJourney({
    hasDraft: Boolean($('prompt').value.trim()), reviewed: Boolean(result),
    hasCandidate: candidate, previewReason: previewState.reason,
    pointCount: refinementCards.filter(card => !['answer', 'builder'].includes(card.kind)).length,
    requiredCount: refinementCards.filter(card => card.question?.requiredForReadiness).length,
  });
  $('journey-title').textContent = guidance.title;
  $('journey-detail').textContent = guidance.detail;
  for (const step of document.querySelectorAll('[data-flow-step]')) {
    const active = step.dataset.flowStep === guidance.stage;
    step.classList.toggle('active', active);
    if (active) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current');
  }
  $('draft-panel').classList.toggle('reviewed', Boolean(result));
  $('refinement-workspace').classList.toggle('has-preview', candidate);
  if (!candidate) $('refinement-workspace').hidden = false;
  const previewLink = document.querySelector('.nav-item[href="#revision-preview"]');
  previewLink.setAttribute('aria-disabled', String(!candidate));
  previewLink.tabIndex = candidate ? 0 : -1;
  previewLink.title = candidate ? '' : 'Build a revised prompt first';
}
function showPoint(id, focus = false) {
  const state = showGuidedPoint({ cards: refinementCards, currentId: id, container: $('refinement-cards'),
    counter: $('point-counter'), previous: $('point-back'), next: $('point-next'), build: $('generate-revision'), focus, guidanceLevel });
  currentPointId = state.currentId;
  const current = refinementCards.find(card => card.id === currentPointId);
  const hasConflictAction = [current?.finding, ...(current?.relatedFindings ?? [])].some(finding => ['help-boundary-conflict', 'rewrite-scope-conflict', 'length-conflict'].includes(finding?.id));
  if (hasConflictAction) { $('point-next').classList.remove('primary'); $('point-next').classList.add('secondary'); $('generate-revision').classList.remove('primary'); $('generate-revision').classList.add('secondary'); }
  if (focus) ([...$('refinement-cards').children].find(element => !element.hidden) ?? $('generate-revision')).scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return state;
}
function comparisonInputs() {
  const p = selected();
  return { ...analysisInput(), helpLevel: $('help-level').value, preferences: effective(), product: $('product').value, currentModel: $('current-model').value,
    preset: { id: selectedId, version: p?.version ?? null } };
}
function refreshComparisonState() {
  const outdated = !!result && (!reviewedComparison || reviewedComparison !== comparisonSignature(comparisonInputs()));
  for (const id of ['stale', 'models-stale', 'evidence-stale']) $(id).hidden = !outdated;
}
function captureWorkspace() {
  return {
    prompt: $('prompt').value, context: $('revision-context').value, goal: $('revision-goal').value, helpLevel: $('help-level').value,
    product: $('product').value, currentModel: $('current-model').value, capturedContext: clone(capturedContext), taskCorrection: clone(taskCorrection),
    revision: revisionSession.capture(),
    apiSelectedInstructions: clone(apiSelectedInstructions),
    suggestions: [...document.querySelectorAll('[data-suggestion]')].map(box => ({ id: box.dataset.suggestion, selected: box.checked, text: $(`text-${box.dataset.suggestion}`).value })),
    suggestionDefinitions: clone(activeSuggestions),
    questionIds: [...document.querySelectorAll('[data-question-id] textarea')].map(field => field.id.replace(/^question-/, '')),
    questionDefinitions: clone(activeQuestions),
    skippedQuestionIds: [...skippedQuestionIds],
    currentPointId,
    promptBuilder: clone(promptBuilderState),
    reviewResult: clone(result), analysis: clone(analysisRecord), reviewedAnalysisInput: clone(reviewedAnalysisInput), reviewedComparison,
    originalPrompt: original ?? '', hasHistory: history.length > 0,
  };
}
function showCandidate() {
  const candidate = revisionSession.candidate;
  $('revised-prompt').value = candidate?.text ?? '';
  $('revision-record').replaceChildren(); $('revision-notes').replaceChildren();
  $('refinement-workspace').hidden = Boolean(candidate);
  if (!candidate) { updateRevisionState(); return; }
  $('revision-record').append(renderSection(explainRevision(candidate, candidate.text)));
  const notes = node('ul');
  for (const item of candidate.record.changes ?? []) notes.append(node('li', item.detail ?? item.purpose ?? 'A recorded change'));
  for (const item of candidate.record.unresolved ?? []) notes.append(node('li', typeof item === 'string' ? item : item.message ?? item.detail ?? 'One detail still needs your decision.'));
  $('revision-notes').append(notes); updateRevisionState();
}
function restoreWorkspace(state) {
  apiAssistance?.clear(); apiSelectedInstructions = clone(state.apiSelectedInstructions ?? []);
  clearRewrite(); hideTaskSuggestion(); classifierStatus('');
  promptBuilderState = sanitizePromptBuilder(state.promptBuilder ?? {
    selected: ['goal', 'context'].filter(id => String(state[id] ?? '').trim()), values: { goal: state.goal ?? '', context: state.context ?? '' },
  });
  $('prompt').value = state.prompt ?? ''; $('revision-context').value = state.context ?? ''; $('revision-goal').value = state.goal ?? '';
  $('help-level').value = state.helpLevel ?? 'unspecified'; $('product').value = state.product ?? 'unknown'; $('current-model').value = state.currentModel ?? '';
  capturedContext = clone(state.capturedContext ?? null); taskCorrection = clone(state.taskCorrection ?? null); revisionSession.restore(state.revision);
  skippedQuestionIds = [...(state.skippedQuestionIds ?? [])];
  currentPointId = state.currentPointId ?? null;
  result = clone(state.reviewResult ?? null); reviewedAnalysisInput = clone(state.reviewedAnalysisInput ?? null); reviewedComparison = state.reviewedComparison ?? null;
  generation++; revision++;
  if (result) {
    renderReview(state.suggestions ?? [], state.questionIds ?? null, state.questionDefinitions ?? null, state.suggestionDefinitions ?? null); setVisible(true);
    if (state.analysis) renderAnalysis(state.analysis.analysis, state.analysis.origin, state.analysis.input);
    // The last Review can have different cards from a later Build. Restore the
    // saved point only after the newer analysis has restored its own cards.
    showPoint(state.currentPointId ?? null);
  } else {
    analysisRecord = null; renderQuestions([]); renderSuggestions([], []);
    $('response-checks-view').replaceChildren(); $('response-checks').hidden = true;
    $('analysis-more').replaceChildren(); $('analysis-record').replaceChildren();
    $('criteria-coverage-view').replaceChildren();
    setVisible(false); renderAnswers();
  }
  if (taskCorrection) { fillTaskControls(taskCorrection.id); $('task-description').value = taskCorrection.description; renderHelpOptions(taskCorrection.id); }
  showCandidate();
  $('draft-panel').open = !result;
  $('char-count').textContent = `${$('prompt').value.length.toLocaleString()} characters`;
  $('review').disabled = !snapshot || !$('prompt').value.trim(); $('undo').disabled = !history.length;
}
async function replaceSource(source) {
  const before = captureWorkspace();
  if (hasSessionWork(before) && !await askDialog({ title: 'Load a different draft?', message: 'This clears the extra context, answers, selected additions and proposal for the current draft. Saved preferences stay the same. Undo can restore the previous draft and its review context.', confirm: 'Load new draft' })) return false;
  clearProblem();
  history.push(before); if (history.length > 20) history.shift();
  restoreWorkspace(newDraftWorkspace(before, source));
  result = null; reviewedComparison = null; reviewedAnalysisInput = null; analysisRecord = null;
  $('technical-record').textContent = ''; $('review-overview').replaceChildren(); $('source-view').replaceChildren();
  $('audit').replaceChildren(); $('policy-view').replaceChildren(); $('calculations-view').replaceChildren();
  $('response-checks-view').replaceChildren(); $('response-checks').hidden = true;
  $('analysis-record').replaceChildren(); $('analysis-more').replaceChildren();
  $('criteria-coverage-view').replaceChildren(); skippedQuestionIds = [];
  renderQuestions([]); renderSuggestions([], []);
  setVisible(false); goTo('draft', 'prompt'); return true;
}
function analysisInput() { return { ...compositionInput(), answers: revisionSession.getAnswers() }; }
function analysisSignature() { return JSON.stringify(analysisInput()); }
function setStep(sectionId) {
  for (const link of document.querySelectorAll('.nav-item')) {
    const active = link.getAttribute('href') === `#${sectionId}`;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
  }
}
function goTo(sectionId, focusId = sectionId) {
  const point = refinementCards.find(card => card.question && `question-${card.question.id}` === focusId);
  if (point) showPoint(point.id);
  setStep(focusId === 'revision-heading' || sectionId === 'revision-preview' ? 'revision-preview' : sectionId);
  const target = $(focusId);
  const pane = target.closest('[data-tool-pane]');
  if (pane) openTools(pane.dataset.toolPane, document.activeElement);
  else {
    tools.close(false);
    if (sectionId === 'review-area' && focusId !== 'revision-heading' || target.closest('#refinement-workspace')) $('refinement-workspace').hidden = false;
  }
  revealAndFocus(target, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
}
function refreshTechnicalData() {
  if (!$('technical-details').open) { $('technical-record').textContent = ''; return; }
  $('technical-record').textContent = JSON.stringify({
    review: result?.audit ?? null,
    promptAnalysis: analysisRecord ? { origin: analysisRecord.origin, input: analysisRecord.input, analysis: analysisRecord.analysis } : null,
    revision: revisionSession.candidate ? { generated: revisionSession.candidate.record, currentPreview: revisionSession.candidate.text, currentPreviewValidation: revisionSession.candidate.previewValidation ?? null } : null,
    referenceSnapshot: snapshot?.snapshotId ?? null,
  }, null, 2);
}
function findingDetails(findings) {
  const detail = node('details', null, 'refinement-evidence'); detail.append(node('summary', 'Why this point?'));
  detail.dataset.guidanceDetail = 'reason';
  for (const finding of findings) {
  detail.append(node('p', finding.explanation), node('p', finding.action));
  for (const item of (finding.evidence ?? []).slice(0, 3)) detail.append(node('p', `${item.section ?? 'Prompt'}`, 'helper small'), node('blockquote', item.text));
  const references = node('details', null, 'criterion-references'); references.dataset.guidanceDetail = 'references'; references.append(node('summary', 'Guidelines behind this check'));
  for (const ref of finding.criterionRefs ?? []) {
    const item = node('div', null, 'criterion'); item.append(node('strong', ref.label));
    const definition = snapshot.criteria.find(c => c.id === ref.id && c.sourceId === ref.sourceId);
    if (definition?.description) item.append(node('p', definition.description));
    if (ref.check ?? definition?.check) item.append(node('p', ref.check ?? definition.check));
    if (ref.application) item.append(node('p', ref.application));
    const source = snapshot.sources.find(s => s.id === ref.sourceId);
    if (source && safeUrl(source.url)) { const link = node('a', `${source.title} ↗`); link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; item.append(link); }
    if (ref.locator) item.append(node('p', `Workbook reference ${ref.id}: ${ref.locator.sheet}, cells ${ref.locator.range}`, 'helper small'));
    references.append(item);
  }
  if (finding.criterionRefs?.length) detail.append(references);
  }
  detail.append(node('p', 'Local wording checks can miss or misread a request. These guidelines are not grades of your prompt or an AI model.', 'helper small')); return detail;
}
function renderAnalysis(analysis, origin, input = analysisInput()) {
  analysisRecord = { origin, input, analysis, signature: JSON.stringify(input) };
  const readable = explainAnalysis(analysisRecord, snapshot);
  $('analysis-more').replaceChildren(renderSection(readable));
  $('analysis-record').replaceChildren(renderSection(readable)); $('analysis-stale').hidden = analysisRecord.signature === analysisSignature();
  $('criteria-coverage-view').replaceChildren(renderSection(explainCriteriaCoverage(analysis, snapshot)));
  renderRefinementFlow();
  renderSources();
  refreshTechnicalData();
}
function fillTaskControls(taskId) {
  const group = groupForTask(taskId) ?? TASK_GROUPS.at(-1);
  $('task-group').value = group.id;
  $('task').replaceChildren(...tasksForGroup(group.id).map(t => new Option(t.label, t.id))); $('task').value = taskId;
}
function renderHelpOptions(taskId) {
  $('help-level').querySelector('option[value="diagnosis_only"]').textContent = taskId === 'debugging' ? 'Find the problem only · no fixes' : 'Feedback only · do not complete the task';
  $('help-level').querySelector('option[value="full_solution"]').textContent = taskId === 'debugging' ? 'Allow a full explanation and fix' : 'Allow a complete answer';
}
function renderAnswers() { renderRefinementFlow(); }
function renderRefinementFlow() {
  const savedAi = $('saved-ai-instructions');
  savedAi.replaceChildren(); savedAi.hidden = !apiSelectedInstructions.length;
  if (apiSelectedInstructions.length) {
    savedAi.append(node('h3', 'Instructions you kept from AI feedback'));
    for (const instruction of apiSelectedInstructions) {
      const label = node('label'), check = node('input'); check.type = 'checkbox'; check.checked = instruction.selected !== false;
      label.append(check, document.createTextNode(instruction.purpose || 'Optional instruction'));
      const field = node('textarea'); field.id = `kept-${instruction.id}`; field.value = instruction.text;
      field.setAttribute('aria-label', instruction.purpose || 'Saved AI instruction');
      check.addEventListener('change', () => { instruction.selected = check.checked; updateRevisionState(); });
      field.addEventListener('input', () => { instruction.text = field.value; updateRevisionState(); });
      savedAi.append(label, field);
    }
    savedAi.append(node('p', 'Uncheck to leave an instruction out of the next build. Your edited wording stays here for this draft.', 'helper small'));
  }
  // Park the one real selector before replacing cards that may contain it.
  $('help-level-home').append($('help-level-field'));
  // Reuse the same goal/context editors when the surrounding cards refresh.
  $('builder-field-home').append($('revision-goal'), $('revision-context'));
  const plan = buildRefinementView({ analysis: analysisRecord?.analysis ?? {}, questions: activeQuestions, answers: revisionSession.getAnswers(), skippedQuestionIds });
  refinementCards = plan.cards;
  $('refinement-cards').replaceChildren(); $('refinement-more').replaceChildren();
  const changed = (preferredId = currentPointId) => { currentPointId = preferredId; renderRefinementFlow(); updateRevisionState(); showPoint(currentPointId, true); };
  const options = item => ({
    createDetails: findingDetails,
    onShowProblem: card => showProblem(card, 'draft', false),
    onResolve: card => showProblem(card, 'draft', true),
    onAnswer: (question, text) => { revisionSession.setAnswer(question.id, question.prompt, text, question.answerRole ?? 'clarification'); updateRevisionState(); },
    onSkip: question => { rememberWizardChange(); const state = guidedCardState(refinementCards, currentPointId); const nextId = adjacentPointId(refinementCards, currentPointId, state.hasNext ? 1 : -1); revisionSession.removeAnswer(question.id); skippedQuestionIds = [...new Set([...skippedQuestionIds, question.id])]; changed(nextId); status('Point skipped. Building again checks whether it is still needed.'); },
    onRemove: question => { rememberWizardChange(); revisionSession.removeAnswer(question.id); if ($('optional-tools-dialog').open) { renderRefinementFlow(); updateRevisionState(); ($('refinement-more').querySelector('summary') ?? $('close-tools')).focus(); } else changed(); status('Added detail removed. Build again to check the draft without it.'); },
    onEditDraft: () => goTo('draft', 'prompt'),
    ...(item.question?.id === 'help-boundary' || item.finding?.id === 'help-boundary-conflict' ? { helpLevelField: $('help-level-field') } : {}),
  });
  for (const item of plan.cards) (item.kind === 'answer' ? $('refinement-more') : $('refinement-cards')).append(renderRefinementCard(item, options(item)));
  $('go-to-help-choice').hidden = $('help-level-home').contains($('help-level-field'));
  $('prompt-options-host').replaceChildren(renderPromptBuilder({
    state: promptBuilderState, goalField: $('revision-goal'), contextField: $('revision-context'),
    onChange: state => { promptBuilderState = sanitizePromptBuilder(state); updateRevisionState(); },
  }));
  const retained = plan.cards.filter(item => item.kind === 'answer').length;
  $('more-refinements').hidden = !retained;
  $('answers-empty').hidden = Boolean(retained);
  $('more-refinements-label').textContent = `Your added details (${retained})`;
  $('analysis-summary').textContent = plan.requiredCount ? 'Start with the missing task detail. Build checks your answers.' : plan.activeCount ? 'Add what helps, then continue. Extra choices are available in Optional tools.' : plan.answeredCount ? 'Your details are kept for this session. Build your preview when ready.' : skippedQuestionIds.length ? 'Build checks skipped points again. You can also keep your draft.' : 'No changes suggested by these local checks. Build a preview or keep your draft.';
  showPoint(currentPointId);
  applyGuidanceLevel(document.body, guidanceLevel);
}
function requestPreviewRebuild(proceed) {
  if (!previewRebuildGuard) previewRebuildGuard = new PreviewRebuildGuard({
    getCandidate: () => revisionSession.candidate,
    confirm: () => askDialog({ title: 'Rebuild this preview?',
      message: 'This preview has changes made after it was built. Rebuilding uses your current draft and details and replaces those preview changes. Undo can restore the earlier preview.',
      confirm: 'Rebuild preview', cancel: 'Keep editing' }),
    onInvalidated: () => status('The preview changed while confirmation was open. Nothing was rebuilt. Choose Build again when ready.', true),
    onError: () => status('The rebuild did not finish. Check the preview before continuing.', true),
  });
  const candidate = revisionSession.candidate, field = $('revised-prompt');
  const selection = { text: field.value, start: field.selectionStart, end: field.selectionEnd, direction: field.selectionDirection };
  const opener = document.activeElement;
  return previewRebuildGuard.intercept(proceed, { onCancel: () => {
    if (revisionSession.candidate !== candidate) return;
    if (field.value === selection.text && Number.isInteger(selection.start) && Number.isInteger(selection.end)) field.setSelectionRange?.(selection.start, selection.end, selection.direction);
    const target = $('problem-dialog').open ? opener : field;
    if (target?.isConnected !== false) target?.focus?.({ preventScroll: true });
    status('Kept your edited preview. Nothing was rebuilt.');
  } });
}
function generateRevision({ rebuildApprovedFor = null } = {}) {
  if (!$('prompt').value.trim()) { status('Add a draft before generating a revision.', true); goTo('draft', 'prompt'); return; }
  const editedCandidate = revisionSession.candidate;
  if (editedCandidate && editedCandidate.text !== editedCandidate.record?.text && rebuildApprovedFor !== editedCandidate) {
    requestPreviewRebuild(approved => generateRevision({ rebuildApprovedFor: approved }));
    return;
  }
  try {
    const beforeGenerate = captureWorkspace();
    rememberOriginal($('prompt').value);
    const currentInput = analysisInput();
    const interpretation = { ...interpretTask($('prompt').value), ...(taskCorrection ? { taskId: taskCorrection.id } : {}) };
    const analysis = analyzePrompt({ ...currentInput, interpretation }, snapshot);
    skippedQuestionIds = [];
    renderHelpOptions(interpretation.taskId);
    const help = promptHelp($('prompt').value, interpretation, effective(), analysis);
    activeQuestions = clone(help.questions);
    renderSuggestions(help.suggestions);
    renderAnalysis(analysis, 'Build revised prompt', currentInput);
    if (analysis.readiness?.status === 'clarify') {
      if (revisionSession.candidate) { rememberWizardChange(beforeGenerate); revisionSession.candidate = null; showCandidate(); }
      status('Add the missing task detail above, then build your revised prompt.', true);
      const id = analysis.readiness.requiredClarifications[0]?.id;
      goTo('review-area', $(`question-${id}`) ? `question-${id}` : 'review-heading');
      return;
    }
    const candidate = revisionSession.generate(compositionInput()); rememberWizardChange(beforeGenerate); showCandidate();
    const validation = candidate.record.validation;
    status(validation?.requiresClarification ? validation.clarificationMessage ?? 'Add the missing task detail.' : validation?.requiresResolution ? 'Choose how much help you want in the flagged point, then build again.' : 'Your revised prompt is ready to check. Choose Use or Copy.', validation?.requiresResolution || validation?.requiresClarification);
    refreshTechnicalData(); goTo('review-area', validation?.requiresClarification ? 'review-heading' : 'revision-heading');
    return candidate;
  } catch (error) { status(`Could not generate a revision: ${error.message}. Your draft is intact.`, true); }
}

const initialPresets = () => [
  { id: 'balanced', name: 'Balanced review', version: 1, settings: sanitizePreferences(DEFAULT_PREFERENCES) },
  { id: 'writing-help', name: 'Writing help', version: 1, settings: sanitizePreferences({ offerContext: true, offerFormat: false }) },
  { id: 'coding-help', name: 'Coding help', version: 1, settings: sanitizePreferences({ offerContext: true, offerFormat: true }) },
];
const status = (message, warning = false) => { $('status').textContent = message; $('status').classList.toggle('warning', warning); };
const selected = () => presets.find(x => x.id === selectedId);
const neutral = () => sanitizePreferences(DEFAULT_PREFERENCES);
const effective = () => sanitizePreferences({
  offerFormat: $('offerFormat').checked, offerContext: $('offerContext').checked,
  offerAssumptions: $('offerAssumptions').checked, priority: $('priority').value,
  requireVerifiedFree: $('requireVerifiedFree').checked,
  excludedFamilies: [...document.querySelectorAll('[data-family]:checked')].map(x => x.dataset.family),
});
const isDirty = () => !same(effective(), selected()?.settings ?? neutral());

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function fillSettings(settings) {
  const p = sanitizePreferences(settings);
  for (const key of ['offerFormat', 'offerContext', 'offerAssumptions', 'requireVerifiedFree']) $(key).checked = p[key];
  $('priority').value = p.priority;
  for (const box of document.querySelectorAll('[data-family]')) box.checked = p.excludedFamilies.includes(box.dataset.family);
  updatePresetState();
}
function updatePresetState() {
  const p = selected();
  $('preset-state').textContent = `Active: ${p?.name ?? 'Neutral settings'}${selectedId === defaultId && p ? ' · Your default' : ''}${isDirty() ? ' · Changes for this review only' : ''}`;
  const settings = effective();
  $('settings-summary').textContent = `Format suggestions ${settings.offerFormat ? 'on' : 'off'} · Context questions ${settings.offerContext ? 'on' : 'off'} · Assumptions text ${settings.offerAssumptions ? 'on' : 'off'}.`;
  $('remember-target').textContent = `Saves only the selected preference to “${p?.name ?? 'a new preset'}”. Other edits stay temporary.`;
  $('save').disabled = !p;
  $('rename').disabled = !p;
  $('make-default').disabled = !p;
  $('delete-preset').disabled = !p;
}
function renderPresets(page) {
  const paged = pagePresets(presets, selectedId, page);
  $('preset').replaceChildren();
  $('preset').append(new Option('Neutral settings · unsaved', ''));
  for (const p of paged.options) $('preset').append(new Option(`${p.name}${p.id === defaultId ? ' · default' : ''}`, p.id));
  if (!selectedId || paged.options.some(p => p.id === selectedId)) $('preset').value = selectedId; else $('preset').selectedIndex = -1;
  $('preset-paging').hidden = paged.pageCount <= 1; $('preset-page').textContent = `${paged.page + 1} / ${paged.pageCount}`;
  $('preset-prev').disabled = paged.page <= 0; $('preset-next').disabled = paged.page >= paged.pageCount - 1;
  $('preset-prev').onclick = () => renderPresets(paged.page - 1); $('preset-next').onclick = () => renderPresets(paged.page + 1);
  if (page === undefined) $('preset-name').value = selected()?.name ?? '';
  updatePresetState();
}
async function readSavedPresets() {
  let saved = null;
  try {
    saved = PREVIEW ? JSON.parse(localStorage.getItem(KEY) || 'null') : (await chrome.storage.local.get(KEY))[KEY];
  } catch { status('Saved presets could not be read. Neutral defaults are available.', true); }
  if (saved?.schemaVersion === 1 && Array.isArray(saved.presets)) {
    const ids = new Set();
    presets = saved.presets.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && !ids.has(p.id) && ids.add(p.id)).map(p => ({ id: p.id.slice(0, 100), name: p.name.slice(0, 60), version: Number.isSafeInteger(p.version) ? p.version : 1, settings: sanitizePreferences(p.settings) }));
    defaultId = presets.some(p => p.id === saved.defaultId) ? saved.defaultId : '';
  } else presets = initialPresets();
  selectedId = defaultId;
  renderPresets(); fillSettings(selected()?.settings ?? neutral());
}
async function persist() {
  // Whitelist settings; prompt, context, review, history and credentials never enter storage.
  const payload = { schemaVersion: 1, defaultId, presets: presets.map(p => ({ id: p.id, name: p.name, version: p.version, settings: sanitizePreferences(p.settings), updatedAt: p.updatedAt ?? null })) };
  try {
    if (PREVIEW) localStorage.setItem(KEY, JSON.stringify(payload));
    else await chrome.storage.local.set({ [KEY]: payload });
    return true;
  } catch { status('Preferences could not be saved. Your temporary settings and draft are still available.', true); return false; }
}
function stale() {
  generation++;
  hideTaskSuggestion(); classifierStatus('');
  if (result) $('stale').hidden = false;
  updatePresetState();
  updateRevisionState();
}
function promptEdited() {
  revision++; taskCorrection = null; stale();
  $('char-count').textContent = `${$('prompt').value.length.toLocaleString()} characters`;
  $('review').disabled = !snapshot || !$('prompt').value.trim();
  $('undo').disabled = !history.length;
}
function changePrompt(text, previousState = null) {
  if (text === $('prompt').value && previousState === null) return;
  rememberWizardChange(previousState);
  $('prompt').value = text; promptEdited();
}
function rememberWizardChange(state = null) {
  history.push(state ?? captureWorkspace()); if (history.length > 20) history.shift(); $('undo').disabled = false;
}
function rememberOriginal(text) {
  if (original !== null) return;
  original = text; $('original').textContent = text; $('restore').disabled = false;
}
function setVisible(visible) {
  for (const key of ['instructions', 'models', 'sources']) {
    $(`tool-open-${key}`).disabled = !visible;
    $(`tool-open-${key}`).title = visible ? '' : 'Review a prompt first';
  }
  for (const id of ['model-options', 'evidence-options']) $(id).hidden = !visible;
  for (const id of ['review-area', 'recommendations', 'evidence']) {
    $(id).hidden = !visible;
    const link = document.querySelector(`.nav-item[href="#${id}"]`);
    if (link) { link.setAttribute('aria-disabled', String(!visible)); link.tabIndex = visible ? 0 : -1; link.title = visible ? '' : 'Review a prompt first'; }
  }
  if (!visible) { $('draft-panel').open = true; setStep('draft'); }
  refreshJourney();
}
/** Optional local-model task suggestion. Runs only after a deliberate Review and never changes the review itself. */
const taskLabels = Object.fromEntries(TASKS.map(task => [task.id, task.label]));
let taskClassifier = null, suggestedTask = null, taskModelSource = null;
function classifierStatus(text) { $('classifier-status').textContent = text; $('classifier-note').textContent = text ? text : ''; $('classifier-note').hidden = !text; }
function hideTaskSuggestion() { suggestedTask = null; taskModelSource = null; $('task-suggestion').hidden = true; $('task-suggestion-text').textContent = ''; }
function taskModelIsCurrent(source = taskModelSource) {
  return Boolean(source && source === taskModelSource && result && $('use-local-model').checked
    && source.generation === generation && source.prompt === $('prompt').value && source.signature === analysisSignature());
}
function refreshModelProposals() {
  if (taskModelSource && !taskModelIsCurrent()) { hideTaskSuggestion(); classifierStatus(''); }
  if (rewriteSource && !rewriteIsCurrent()) {
    clearRewrite(); rewriteStatus('Your preview or details changed. Ask for better wording again.');
  }
}
async function suggestTaskWithModel(token, prompt, interpretation) {
  if (!$('use-local-model').checked) { classifierStatus(''); return; }
  const source = taskModelSource = { generation: token, prompt, signature: analysisSignature() };
  classifierStatus('Loading the local model…');
  const loaded = await loadLocalEmbedder();
  if (!taskModelIsCurrent(source)) return;
  if (!loaded.ok) { classifierStatus(loaded.detail ? `${loaded.message} Detail: ${loaded.detail}` : loaded.message); return; }
  try {
    taskClassifier ??= createTaskClassifier({ embed: loaded.embed });
    const classification = await taskClassifier.classify(prompt);
    if (!taskModelIsCurrent(source)) return;
    const plan = planSuggestion(interpretation, classification, taskLabels);
    if (!plan.show) {
      classifierStatus(classification.status === 'abstain' ? 'The local model was not sure, so it made no suggestion.' : plan.reason === 'agrees_with_rules' ? 'The local model agrees with the current reading.' : '');
      return;
    }
    suggestedTask = { id: plan.taskId, label: plan.label };
    $('task-suggestion-text').textContent = plan.rulesFoundNoCue
      ? `The wording rules found no clear task. The local model suggests “${plan.label}”. This is only a suggestion; you decide.`
      : `The wording rules read this as “${plan.rulesLabel}”. The local model suggests “${plan.label}” instead. This is only a suggestion; you decide.`;
    $('task-suggestion').hidden = false; classifierStatus('');
  } catch { if (taskModelIsCurrent(source)) classifierStatus('The local model could not finish. Rules-only review is unchanged.'); }
}
$('use-suggested-task').addEventListener('click', () => {
  if (!suggestedTask) return;
  if (!taskModelIsCurrent()) { hideTaskSuggestion(); classifierStatus(''); status('Your draft or details changed. Review again before choosing a model suggestion.', true); return; }
  taskCorrection = { id: suggestedTask.id, description: suggestedTask.label }; hideTaskSuggestion(); runReview();
});
$('dismiss-suggested-task').addEventListener('click', () => { hideTaskSuggestion(); status('Kept the current task reading.'); });
$('use-local-model').addEventListener('change', () => { hideTaskSuggestion(); classifierStatus(''); });
async function runReview() {
  tools.close(false); clearRewrite(); hideTaskSuggestion(); classifierStatus('');
  const prompt = $('prompt').value;
  const requestedAnalysisInput = analysisInput();
  const requestedComparison = comparisonSignature(comparisonInputs());
  if (!prompt.trim()) { status('Add a draft before reviewing.', true); goTo('draft', 'prompt'); return; }
  rememberOriginal(prompt);
  const token = ++generation;
  $('review').disabled = true; status('Reviewing this snapshot with local rules…');
  // Yield to paint and guard against late results after editing, dismissal or reset.
  await new Promise(resolve => requestAnimationFrame(resolve));
  try {
    const p = selected();
    const next = review({ prompt, inputRevision: revision, taskOverride: taskCorrection?.id,
      analysisInput: requestedAnalysisInput,
      taskDescription: taskCorrection?.description, preferences: effective(),
      currentModel: { name: $('current-model').value.trim(), identityStatus: $('current-model').value.trim() ? 'user_supplied' : 'unknown' },
      context: { ...(capturedContext ?? {}), product: $('product').value },
      preset: { id: selectedId || null, name: p?.name ?? 'Neutral settings', version: p?.version ?? null, savedSettings: clone(p?.settings ?? neutral()), temporaryChanges: isDirty() },
    }, snapshot);
    if (token !== generation || requestedComparison !== comparisonSignature(comparisonInputs())) return;
    result = next; reviewedAnalysisInput = requestedAnalysisInput; reviewedComparison = requestedComparison; skippedQuestionIds = []; currentPointId = null; renderReview(); setVisible(true); refreshComparisonState();
    showPoint(null);
    $('draft-panel').open = false; $('refinement-workspace').hidden = false;
    status('Review ready. Work through one point at a time, or build a preview when ready.');
    void suggestTaskWithModel(token, prompt, next.interpretation);
    goTo('review-area', 'review-heading');
  } catch (error) { status(`Review could not finish: ${error.message}. Your draft is intact.`, true); }
  finally { $('review').disabled = !snapshot || !$('prompt').value.trim(); }
}
function renderQuestions(questions = [], restoredQuestions = null) {
  activeQuestions = clone(questions);
  renderRefinementFlow();
}
function arrangeSuggestions() {
  const cards = [...$('suggestions').children, ...$('suggestions-more').children];
  cards.forEach((card, index) => $(index < 3 ? 'suggestions' : 'suggestions-more').append(card));
  $('suggestion-options').hidden = !cards.length; $('more-suggestions').hidden = cards.length <= 3;
}
function renderSuggestions(definitions = [], restoredStates = null) {
  const prior = restoredStates ?? [...document.querySelectorAll('[data-suggestion]')].map(box => ({ id: box.dataset.suggestion, selected: box.checked, text: $(`text-${box.dataset.suggestion}`).value }));
  const prepared = mergeSuggestionState(definitions, activeSuggestions, prior, { restoreExact: restoredStates !== null });
  activeSuggestions = prepared.map(({ selected, editedText, ...definition }) => definition);
  $('suggestions').replaceChildren();
  $('suggestions-more').replaceChildren();
  $('suggestion-options').hidden = !prepared.length;
  for (const [index, s] of prepared.entries()) {
    const card = node('div', null, 'suggestion extra-refinement'), check = node('input'); check.type = 'checkbox'; check.id = `use-${s.id}`;
    check.dataset.suggestion = s.id;
    check.checked = s.selected;
    check.addEventListener('change', updateRevisionState);
    const body = node('div'), label = node('label', s.purpose); label.htmlFor = check.id;
    const reason = node('p', s.previouslySelected ? 'Previously selected — still included until you remove it.' : s.reason, 'helper small');
    const editor = node('details', null, 'extra-instruction-editor'); editor.append(node('summary', 'View or edit instruction'));
    const text = node('textarea'); text.id = `text-${s.id}`; text.value = s.editedText;
    text.setAttribute('aria-label', `Edit suggested text: ${s.purpose}`);
    text.addEventListener('input', updateRevisionState);
    const dismiss = node('button', 'Remove option', 'quiet'); dismiss.addEventListener('click', () => { rememberWizardChange(); activeSuggestions = activeSuggestions.filter(item => item.id !== s.id); card.remove(); arrangeSuggestions(); updateRevisionState(); if ($('optional-tools-dialog').open) $('tool-pane-instructions').focus(); else goTo('review-area', 'generate-revision'); });
    editor.append(text, dismiss);
    body.append(label, reason, editor); card.append(check, body); $(index < 3 ? 'suggestions' : 'suggestions-more').append(card);
  }
  arrangeSuggestions();
}
function renderReview(restoredSuggestions = null, restoredQuestions = null, restoredDefinitions = null, restoredSuggestionDefinitions = null) {
  const r = result;
  fillTaskControls(r.interpretation.taskId);
  renderHelpOptions(r.interpretation.taskId);
  $('detected-task').textContent = r.interpretation.label;
  $('task-description').value = r.interpretation.summary;
  $('task-method').textContent = `${r.interpretation.corrected ? 'This is the task you selected.' : 'This is our best match from the wording. You can change it below.'} ${r.interpretation.metric ? 'A related published test category is available as a rough guide.' : 'We do not have suitable model-comparison results for this kind of request.'}`;
  activeQuestions = clone(restoredDefinitions ?? r.questions);
  renderSuggestions(restoredSuggestionDefinitions ?? r.suggestions, restoredSuggestions);
  renderRanking(r); renderEvidence(r);
  renderAnalysis(r.analysis ?? analyzePrompt(reviewedAnalysisInput ?? analysisInput(), snapshot), 'Review my prompt', reviewedAnalysisInput ?? analysisInput()); updateRevisionState();
}
function renderRanking(r) {
  const readable = explainReview(r, snapshot);
  const answerGuide = responseReviewGuidance(r.analysis);
  $('response-checks').hidden = !answerGuide;
  $('response-checks-view').replaceChildren(...(answerGuide ? [renderSection(answerGuide)] : []));
  $('ranking-summary').textContent = r.ranking.length ? `A rough guide for this task, based on saved test results and “${r.audit.preset?.name ?? 'Neutral settings'}”. These exact versions may not be available in your account. The fit labels are a first draft, not a promise about the next answer.` : 'We do not have enough matching evidence to compare models for this task and these settings. You can still use the prompt feedback.';
  $('ranking').replaceChildren();
  for (const item of r.ranking) {
    const card = node('article', null, 'model-card');
    card.append(node('span', String(item.rank).padStart(2, '0'), 'rank'), node('h3', item.family), node('span', item.fitLabel ?? 'Not enough evidence', 'tag'));
    if (item.evidenceStatus === 'Mixed evidence') card.append(node('span', 'Mixed evidence', 'tag gap'));
    const peers = r.ranking.filter(x => x.rank === item.rank && x.modelId !== item.modelId);
    const comparison = peers.length ? `Shares this position with ${peers.map(x => x.family).join(', ')} on the same published test.` : item.rank === 1 ? 'Highest relevant test result among the options included here.' : 'Another option from the same set of published task tests.';
    card.append(node('p', comparison));
    const detail = node('details'), sum = node('summary', 'Which version was compared?'); detail.append(sum, renderSection(explainCandidate(item, snapshot, r.ranking))); card.append(detail);
    const url = destination(item.family);
    if (url) { const link = node('a', `Open ${item.family} ↗`, 'open-tool'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.addEventListener('click', () => status('Opened a destination. Your prompt has not been inserted or sent.')); card.append(link); }
    $('ranking').append(card);
  }
  const current = r.currentModel;
  const currentMessage = current?.matchedModelId ? current.filter?.included === false ? 'The version you entered was left out by these settings. You can still choose to use it.' : 'The version you entered has been matched to the reference package. That does not verify what the website is actually running.' : current?.supplied && current.supplied !== 'Unknown' ? `We could not match “${current.supplied}” to one exact version in the references.` : 'Your exact model version is unknown. You can still keep using your current tool.';
  $('current-model-result').replaceChildren(node('strong', 'Keeping your current model is valid. '), node('span', currentMessage));
  if (current?.result) { const d = node('details'); d.append(node('summary', 'What do we know about your current choice?'), renderSection(explainCandidate(current.result, snapshot, r.ranking))); $('current-model-result').append(d); }
  $('review-settings').textContent = `Last review used “${r.audit.preset?.name ?? 'Neutral settings'}”${r.audit.preset?.temporaryChanges ? ' with temporary changes' : ''}. Left out: ${r.audit.preferences.excludedFamilies.length ? r.audit.preferences.excludedFamilies.join(', ') : 'no model families'}.`;
  $('unranked').replaceChildren();
  if (r.unranked?.length) $('unranked').append(renderSection({ title: 'These versions were not given a fit label', paragraphs: ['The required evidence does not match this request or the recorded model settings. That does not mean these models performed badly.'], table: { columns: ['Model version', 'Comparison result'], rows: r.unranked.map(item => [item.name, 'Not enough matching evidence']) } }));
  else $('unranked').append(node('p', 'No additional models were left without a comparison result.', 'helper'));
  const keyLimits = ['These are saved published results, not a test of your exact prompt.', 'The fit labels are provisional. We have not verified current account access or whether one model will do better on your request.'];
  if (r.analysis?.findings.some(f => f.id === 'learning-evidence-gap')) keyLimits.push('Coding tests do not measure whether a model respects hints-only or learning boundaries.');
  if (r.audit.preferences.priority !== 'performance') keyLimits.push(`We do not have comparable ${r.audit.preferences.priority === 'cost' ? 'prices' : 'timings'}, so this preference did not change the order.`);
  if (r.audit.preferences.requireVerifiedFree) keyLimits.push('Only verified free access was allowed. None of the reference versions has verified free consumer access.');
  const ul = node('ul');
  for (const limit of keyLimits) ul.append(node('li', limit));
  const full = node('details'); full.append(node('summary', 'What should I be careful about?'), renderSection(readable.limitations));
  $('limitations').replaceChildren(ul, full);
}
function destination(family = '') {
  const f = family.toLowerCase();
  if (f.includes('gpt') || f.includes('openai')) return 'https://chatgpt.com/';
  if (f.includes('gemini')) return 'https://gemini.google.com/';
  if (f.includes('claude')) return 'https://claude.ai/';
  return null;
}
function renderEvidence(r) {
  const readable = explainReview(r, snapshot);
  $('review-overview').replaceChildren(renderSection({ ...readable.overview, sections: [] }));
  $('policy-view').replaceChildren(renderSection(readable.comparison));
  $('calculations-view').replaceChildren();
  if (readable.candidates.length) {
    const all = node('details'); all.append(node('summary', `See the published results and calculation for each version (${readable.candidates.length})`));
    for (const candidate of readable.candidates) { const detail = node('details'); detail.append(node('summary', candidate.title), renderSection(candidate)); all.append(detail); }
    $('calculations-view').append(all);
  }
  $('audit').replaceChildren(...(readable.overview.sections ?? []).map(part => renderSection(part)), renderSection(readable.filters));
  renderSources(); refreshTechnicalData();
}
function renderSources() {
  $('source-view').replaceChildren();
  if (!result || !snapshot) return;
  const readable = explainReview(result, snapshot);
  $('source-view').append(node('h4', 'Model comparison: sources used on the last Review'), node('p', 'Generating a revised prompt does not silently rerank the models. These comparison sources belong to the last Review.', 'helper'));
  for (const source of readable.sources) $('source-view').append(renderSection(source));
  const latestAnalysis = analysisRecord?.analysis ?? result.analysis;
  const guidelineIds = new Set((latestAnalysis?.findings ?? []).flatMap(f => (f.criterionRefs ?? []).map(c => c.sourceId)));
  const guidelineSources = snapshot.sources.filter(s => guidelineIds.has(s.id));
  if (guidelineSources.length) {
    const related = node('details'); related.append(node('summary', 'Prompt feedback: guidelines used on the latest check'), node('p', `Latest prompt check: ${analysisRecord?.origin ?? 'Review my prompt'}. These guidelines support the wording feedback, not the model score.`, 'helper'));
    for (const source of guidelineSources) related.append(renderSection(explainSource(source, snapshot)));
    $('source-view').append(related);
  }
  if (!readable.sources.length) $('source-view').append(node('p', 'No benchmark result was used for a numerical ranking on the last Review. Guideline-based prompt feedback can still be available.', 'helper'));
}
function safeUrl(url) { try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch { return false; } }
function renderLibrary() {
  $('library-view').replaceChildren();
  $('library-view').append(node('p', 'The prototype uses selected records and checks prepared from these documents. It does not reread every page or learn new rules just because another document is added.', 'helper'));
  const groups = [ ['Published model tests', ['livebench-2026-10-25', 'arena-2026-11-11', 'artificial-analysis-method']], ['Guidelines for clear and controllable help', ['horvitz-1999', 'hax-2019', 'nielsen-1994']], ['Responsible AI references and historical assessments', ['nist-2023-2024', 'trustllm-2024', 'fmti-2025-12']] ];
  for (const [title, ids] of groups) {
    const group = node('details'); group.append(node('summary', title));
    for (const source of snapshot.sources.filter(s => ids.includes(s.id))) group.append(renderSection(explainSource(source, snapshot)));
    $('library-view').append(group);
  }
}
function askDialog({ title, message, withName = false, value = '', confirm = 'Continue', cancel = 'Cancel' }) {
  if (pendingDialog) pendingDialog(null);
  $('dialog-title').textContent = title; $('dialog-message').textContent = message;
  $('dialog-name').hidden = !withName; document.querySelector('label[for="dialog-name"]').hidden = !withName;
  $('dialog-name').value = value; $('dialog-confirm').textContent = confirm; $('dialog-cancel').textContent = cancel;
  $('dialog-name').required = withName; $('dialog-name').setCustomValidity('');
  $('preset-dialog').returnValue = ''; $('preset-dialog').showModal();
  (withName ? $('dialog-name') : $('dialog-cancel')).focus();
  return new Promise(resolve => { pendingDialog = resolve; });
}
$('dialog-form').addEventListener('submit', event => {
  if (event.submitter?.value === 'confirm' && $('dialog-name').required && !$('dialog-name').value.trim()) {
    event.preventDefault(); $('dialog-name').setCustomValidity('Enter a name for this preset.'); $('dialog-name').reportValidity(); $('dialog-name').focus();
  }
});
$('dialog-name').addEventListener('input', () => $('dialog-name').setCustomValidity(''));
$('preset-dialog').addEventListener('close', () => {
  const resolve = pendingDialog; pendingDialog = null;
  resolve?.($('preset-dialog').returnValue === 'confirm' ? { name: $('dialog-name').value.trim() } : null);
});
async function saveAs(savedSettings = null) {
  const answer = await askDialog({ title: 'Save as a new preset', message: savedSettings ? 'The selected preference and neutral defaults will be saved locally. Your other edits remain temporary.' : 'Only the visible preference settings will be saved locally.', withName: true, value: `${selected()?.name ?? 'My review'} copy`, confirm: 'Save preset' });
  if (!answer) return;
  if (!answer.name) { status('Enter a name to save a new preset.', true); return; }
  const before = clone(presets), prior = selectedId;
  const p = { id: crypto.randomUUID(), name: answer.name.slice(0, 60), version: 1, settings: sanitizePreferences(savedSettings ?? effective()), updatedAt: new Date().toISOString() };
  presets.push(p); selectedId = p.id;
  if (!await persist()) { presets = before; selectedId = prior; }
  else status(`Saved “${p.name}”. Prompt text was not saved.`);
  renderPresets(); stale();
}
async function capture() {
  if (PREVIEW) { status('Capture is available after loading the extension into Chrome. Paste a draft here for this preview.', true); return; }
  const raw = new URLSearchParams(location.search).get('sourceTabId');
  if (raw === null || !Number.isInteger(Number(raw))) { status('No source tab is attached. Open the wizard from the toolbar on ChatGPT or Gemini, or paste your draft.', true); return; }
  const before = generation;
  $('capture').disabled = true;
  try {
    const response = await chrome.runtime.sendMessage({ type: 'CAPTURE_DRAFT', sourceTabId: Number(raw) });
    if (before !== generation) { status('The draft changed while capturing. The late capture was discarded; your current draft is intact.', true); return; }
    if (!response?.ok) { status(response?.message ?? 'Capture failed. Paste the draft here instead.', true); return; }
    if (!await replaceSource({ prompt: response.prompt, product: response.product, capturedContext: { product: response.product, identityStatus: 'unknown', source: 'manual_capture', capturedAt: response.capturedAt } })) return;
    rememberOriginal(response.prompt);
    status(`Captured the ${response.product} draft once. Exact model is unknown. Press Review when ready.`);
  } catch { status('The source tab is unavailable or access expired. Reopen from its toolbar or paste your draft.', true); }
  finally { $('capture').disabled = false; }
}
function resetSession(announce = true) {
  browserHandoff?.clear();
  apiAssistance?.clear(); apiSelectedInstructions = [];
  tools.close(false);
  returnExampleFocus = false; returnProblemFocus = false;
  if ($('examples-dialog').open) $('examples-dialog').close();
  clearProblem();
  clearRewrite(); hideTaskSuggestion(); generation++; result = null; original = null; history = []; revision = 0; capturedContext = null; taskCorrection = null;
  revisionSession.reset();
  promptBuilderState = sanitizePromptBuilder();
  $('technical-details').open = false; $('technical-record').textContent = ''; $('review-overview').replaceChildren(); $('revision-availability').textContent = '';
  analysisRecord = null; reviewedAnalysisInput = null; reviewedComparison = null; skippedQuestionIds = []; currentPointId = null; refinementCards = []; $('analysis-record').textContent = ''; $('analysis-more').replaceChildren(); $('analysis-summary').textContent = ''; $('analysis-stale').hidden = true;
  $('criteria-coverage-view').replaceChildren();
  for (const details of document.querySelectorAll('#optional-tools-dialog details')) details.open = false;
  $('help-level').value = 'unspecified'; $('detected-task').textContent = ''; $('suggestions-more').replaceChildren();
  for (const id of ['revision-goal', 'revision-context', 'revised-prompt']) $(id).value = '';
  $('revision-record').textContent = ''; $('revision-notes').replaceChildren(); $('revision-preview').hidden = true;
  $('prompt').value = ''; $('current-model').value = ''; $('product').value = 'unknown';
  $('original').textContent = 'No original captured yet.'; $('restore').disabled = true; $('undo').disabled = true;
  renderQuestions([]); renderSuggestions([], []); $('ranking').replaceChildren(); $('audit').textContent = '';
  $('policy-view').replaceChildren(); $('calculations-view').replaceChildren(); $('source-view').replaceChildren(); $('unranked').replaceChildren(); $('current-model-result').replaceChildren();
  $('response-checks-view').replaceChildren(); $('response-checks').hidden = true; $('response-checks').open = false;
  $('task-description').value = ''; fillTaskControls('general'); renderHelpOptions('general'); $('task-method').textContent = ''; $('ranking-summary').textContent = ''; $('review-settings').textContent = ''; $('limitations').replaceChildren(); $('stale').hidden = true;
  setVisible(false); selectedId = defaultId; renderPresets(); fillSettings(selected()?.settings ?? neutral()); promptEdited();
  if (announce) { status('A fresh start: your draft, revisions and review have been cleared. Saved preferences are still available.'); goTo('draft', 'prompt'); }
}

$('prompt').addEventListener('input', promptEdited);
$('review').addEventListener('click', runReview);
$('review-from-models').addEventListener('click', runReview);
$('review-from-evidence').addEventListener('click', runReview);
$('home-link').addEventListener('click', event => { event.preventDefault(); goTo('draft', 'prompt'); });
$('generate-revision').addEventListener('click', generateRevision);
$('point-back').addEventListener('click', () => showPoint(adjacentPointId(refinementCards, currentPointId, -1), true));
$('point-next').addEventListener('click', () => showPoint(adjacentPointId(refinementCards, currentPointId, 1), true));
$('optional-tools-button').addEventListener('click', () => openTools(null, $('optional-tools-button')));
$('guidance-level').addEventListener('change', updateGuidanceLevel);
$('more-tools').addEventListener('click', () => { document.body.classList.add('show-all-tools'); $('tool-open-preferences').focus(); });
$('preview-show-problem').addEventListener('click', () => showProblem({}, 'preview', false));
$('preview-resolve-problem').addEventListener('click', () => showProblem({}, 'preview', true));
$('close-problem').addEventListener('click', () => $('problem-dialog').close());
$('problem-guide').addEventListener('click', enableProblemResolution);
$('problem-edit').addEventListener('click', () => editProblemWording());
for (const button of document.querySelectorAll('[data-resolution]')) button.addEventListener('click', () => resolveProblem(button.dataset.resolution));
$('problem-use-length').addEventListener('click', () => { if ($('problem-word-limit').reportValidity()) resolveProblem({ maxWords: Number($('problem-word-limit').value) }); });
$('problem-dialog').addEventListener('close', () => { if (returnProblemFocus && activeProblem?.opener?.isConnected) activeProblem.opener.focus(); });
$('open-prompt-builder').addEventListener('click', () => openTools('details', $('open-prompt-builder')));
$('go-to-help-choice').addEventListener('click', () => { const card = refinementCards.find(item => item.question?.id === 'help-boundary' || item.finding?.id === 'help-boundary-conflict'); if (guidanceLevel === 'beginner' && card) { showProblem(card, 'draft', true); return; } if (card) showPoint(card.id); goTo('review-area', 'help-level'); });
$('back-to-answers').addEventListener('click', () => {
  if (revisionSession.isStale(compositionInput())) { goTo('review-area', 'generate-revision'); return; }
  goTo('review-area', 'review-heading'); showPoint(currentPointId, true);
});

// ---- Optional local "Suggest better wording" (proposal only; nothing applies without a click) ----
let rewriteController = null, rewriteSource = '';
function rewriteStatus(text) { $('rewrite-status').textContent = text; }
function rewriteIsCurrent() {
  return Boolean(rewriteSource && $('revised-prompt').value === rewriteSource
    && revisionSession.candidate?.text === rewriteSource && revisionSession.canUse(compositionInput()));
}
function clearRewrite() {
  rewriteController?.abort(); rewriteController = null; rewriteSource = '';
  $('rewrite-result').hidden = true; $('rewrite-proposal').value = ''; $('rewrite-warnings').replaceChildren();
  $('rewrite-setup').hidden = true;
  $('cancel-rewording').hidden = true; $('suggest-rewording').disabled = false; rewriteStatus('');
}
$('suggest-rewording').addEventListener('click', async () => {
  if (!revisionSession.canUse(compositionInput())) { rewriteStatus('Build a valid, current preview first, then ask for better wording.'); return; }
  const source = $('revised-prompt').value;
  if (!source.trim()) { rewriteStatus('The preview is empty.'); return; }
  if (source.trim().length > MAX_REWRITE_INPUT_CHARS) { clearRewrite(); rewriteStatus(`The local writing model can review up to ${MAX_REWRITE_INPUT_CHARS.toLocaleString()} characters. Shorten the preview or edit it manually; your preview is unchanged.`); return; }
  clearRewrite(); rewriteSource = source;
  const controller = rewriteController = new AbortController();
  $('suggest-rewording').disabled = true; $('cancel-rewording').hidden = false;
  rewriteStatus('Loading the local writing model… the first time can take a minute.');
  const loaded = await loadLocalGenerator();
  if (controller !== rewriteController || controller.signal.aborted) return;
  if (!rewriteIsCurrent()) { clearRewrite(); rewriteStatus('Your preview or details changed. Ask for better wording again.'); return; }
  if (!loaded.ok) {
    rewriteStatus(loaded.detail ? `${loaded.message} Detail: ${loaded.detail}` : loaded.message);
    $('rewrite-setup').hidden = loaded.code !== 'WRITER_NOT_INSTALLED';
    $('cancel-rewording').hidden = true; $('suggest-rewording').disabled = false; rewriteController = null;
    return;
  }
  rewriteStatus('Writing locally… Your draft is not changed.');
  const outcome = await requestRewrite({ generate: loaded.generate, text: source, taskLabel: taskCorrection?.description ?? result?.interpretation?.label, signal: controller.signal });
  if (controller !== rewriteController) return;
  if (!rewriteIsCurrent()) { clearRewrite(); rewriteStatus('Your preview or details changed. Ask for better wording again.'); return; }
  $('cancel-rewording').hidden = true; $('suggest-rewording').disabled = false; rewriteController = null;
  rewriteStatus(outcome.status === 'proposal' ? 'Here is a suggestion. Read it, then choose what to do.' : outcome.message);
  if (outcome.status !== 'proposal') return;
  $('rewrite-proposal').value = outcome.text;
  $('rewrite-warnings').replaceChildren(...outcome.warnings.map(w => { const li = document.createElement('li'); li.textContent = w; return li; }));
  $('rewrite-result').hidden = false;
});
$('cancel-rewording').addEventListener('click', () => { rewriteController?.abort(); rewriteController = null; $('cancel-rewording').hidden = true; $('suggest-rewording').disabled = false; rewriteStatus('Stopped. Nothing was changed.'); });
$('rewrite-open-setup').addEventListener('click', () => {
  if (!rewriteIsCurrent()) { clearRewrite(); rewriteStatus('Your preview or details changed. Ask for better wording again when ready.'); return; }
  if (!localModelSetup) { rewriteStatus('Local helper setup is unavailable here. Open the installed Chrome extension and try again. Your preview is unchanged.'); return; }
  localModelSetup.open($('rewrite-open-setup'), 'writing');
});
$('use-rewrite').addEventListener('click', () => {
  if (!rewriteIsCurrent() || !$('rewrite-proposal').value.trim()) { clearRewrite(); rewriteStatus('Your preview or details changed since this suggestion was made, so it was not applied. Ask again.'); return; }
  rememberWizardChange();
  $('revised-prompt').value = $('rewrite-proposal').value;
  $('revised-prompt').dispatchEvent(new Event('input', { bubbles: true }));
  clearRewrite(); rewriteStatus('Put in the preview. You can still edit it or use Undo.');
  goTo('revision-preview', 'revised-prompt');
});
$('copy-rewrite').addEventListener('click', async () => {
  if (!rewriteIsCurrent() || !$('rewrite-proposal').value.trim()) { clearRewrite(); rewriteStatus('Your preview or details changed since this suggestion was made, so it was not copied. Ask again.'); return; }
  const candidate = revisionSession.candidate, field = $('rewrite-proposal'), text = field.value;
  const current = () => revisionSession.candidate === candidate && field.value === text && !$('rewrite-result').hidden && rewriteIsCurrent();
  try {
    await navigator.clipboard.writeText(text);
    if (current()) rewriteStatus('Copied the suggestion. Your preview is unchanged.');
  } catch {
    if (!current()) return;
    field.focus(); field.select(); rewriteStatus('Clipboard access was unavailable. The suggestion is selected for manual copy.');
  }
});
$('dismiss-rewrite').addEventListener('click', clearRewrite);
$('revised-prompt').addEventListener('input', () => {
  const candidate = revisionSession.editCandidate($('revised-prompt').value);
  $('revision-record').replaceChildren(renderSection(explainRevision(candidate, candidate.text)));
  updateRevisionState();
});
$('use-revision').addEventListener('click', () => {
  try {
    const beforeUse = captureWorkspace();
    const text = revisionSession.consume(compositionInput());
    apiSelectedInstructions = [];
    changePrompt(text, beforeUse);
    $('revision-goal').value = ''; $('revision-context').value = ''; $('revised-prompt').value = '';
    promptBuilderState = sanitizePromptBuilder();
    $('help-level').value = 'unspecified';
    $('revision-record').textContent = ''; $('revision-notes').replaceChildren();
    for (const box of document.querySelectorAll('[data-suggestion]:checked')) box.checked = false;
    for (const field of document.querySelectorAll('#refinement-cards textarea, #refinement-more textarea')) field.value = '';
    renderAnswers(); updateRevisionState();
    status('Full revision is now the editable draft. Undo / Restore original are available. Press Review to update recommendations.');
    goTo('draft', 'prompt');
  } catch (error) { status(`${error.message} Generate the revised prompt again before using it.`, true); }
});
$('copy-revision').addEventListener('click', async () => {
  if (!revisionSession.canUse(compositionInput())) { const validation = revisionSession.candidate?.previewValidation ?? revisionSession.candidate?.record.validation; status(validation?.requiresClarification ? validation.clarificationMessage ?? 'Clarify the intended task before copying this proposal.' : 'The proposal is empty, out of date or has conflicting instructions. Check the explanation beside the preview before copying.', true); return; }
  const candidate = revisionSession.candidate, field = $('revised-prompt'), text = field.value;
  const current = () => Boolean(result && revisionSession.candidate === candidate && field.value === text && revisionSession.canUse(compositionInput()));
  try {
    await navigator.clipboard.writeText(text);
    if (current()) status('The full edited revision was copied. Your current draft is unchanged.');
  } catch {
    if (!current()) return;
    field.focus(); field.select(); status('Clipboard access was unavailable. The full revision is selected for manual copy.', true);
  }
});
$('discard-revision').addEventListener('click', () => {
  rememberWizardChange(); revisionSession.candidate = null; $('revised-prompt').value = ''; $('revision-record').textContent = ''; $('revision-notes').replaceChildren(); updateRevisionState(); status('Proposal discarded. Your draft and context remain. Undo can restore the proposal.'); goTo('review-area', 'generate-revision');
});
$('capture').addEventListener('click', capture);
$('reset').addEventListener('click', async () => { if (hasSessionWork(captureWorkspace()) && !await askDialog({ title: 'Clear this prompt session?', message: 'This removes the draft, original, answers, proposal and Undo history in this tab. Saved preference presets stay available.', confirm: 'Clear session' })) return; resetSession(); });
$('product').addEventListener('change', stale); $('current-model').addEventListener('input', stale);
$('task-group').addEventListener('change', () => {
  const next = initialTaskForGroup($('task-group').value, $('task').value);
  $('task').replaceChildren(...tasksForGroup($('task-group').value).map(t => new Option(t.label, t.id))); $('task').value = next?.id ?? '';
  $('task-description').value = next?.label ?? ''; taskCorrection = { id: $('task').value, description: $('task-description').value }; stale();
  renderHelpOptions($('task').value);
});
$('help-level').addEventListener('change', updateRevisionState);
$('task').addEventListener('change', () => { $('task-description').value = TASKS.find(t => t.id === $('task').value)?.label ?? ''; taskCorrection = { id: $('task').value, description: $('task-description').value }; renderHelpOptions($('task').value); stale(); });
$('task-description').addEventListener('input', () => { taskCorrection = { id: $('task').value, description: $('task-description').value }; stale(); });
$('apply-task').addEventListener('click', () => { taskCorrection = { id: $('task').value, description: $('task-description').value }; runReview(); });
$('restore').addEventListener('click', () => { if (original !== null) { changePrompt(original); status('Original wording restored. Press Review to update the assistance.'); goTo('draft', 'prompt'); } });
$('keep-original').addEventListener('click', () => { if (original !== null) { changePrompt(original); status('Keeping your original wording. Model comparison remains optional.'); } });
$('undo').addEventListener('click', () => { if (history.length) { restoreWorkspace(history.pop()); status('The previous draft, context and proposal state were restored. Results still show when another Review is needed.'); goTo('draft', 'prompt'); } });
$('dismiss').addEventListener('click', () => { rememberWizardChange(); clearRewrite(); hideTaskSuggestion(); classifierStatus(''); generation++; result = null; setVisible(false); refreshTechnicalData(); status('Assistance dismissed. Your draft is intact. Undo can restore the review. Nothing runs until another Review.'); goTo('draft', 'prompt'); });
$('keep-model').addEventListener('click', () => status('Keeping your current model. You can still use or dismiss the wording suggestions.'));
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('prompt').value); status('Current editable prompt copied. You decide when and where to submit it.'); } catch { goTo('draft', 'prompt'); $('prompt').select(); status('Clipboard access was unavailable. The draft is selected; use Ctrl+C to copy.', true); } });
$('apply-suggestions').addEventListener('click', () => {
  const texts = [...document.querySelectorAll('[data-suggestion]:checked')].map(x => $(`text-${x.dataset.suggestion}`).value.trim()).filter(Boolean);
  if (!texts.length) { status('Select an optional addition before adding text.', true); return; }
  changePrompt(`${$('prompt').value}\n\n${texts.join('\n\n')}`);
  for (const check of document.querySelectorAll('[data-suggestion]:checked')) check.checked = false;
  updateRevisionState();
  status('Selected text added to your editable draft. Undo is available; press Review to update results.');
  goTo('draft', 'prompt');
});
$('example').addEventListener('click', () => {
  if (!$('example-category').children.length) { $('example-category').replaceChildren(...EXAMPLE_GROUPS.map(group => new Option(group.label, group.id))); renderExampleChoices(); }
  setExamplePreview(false);
  returnExampleFocus = true; $('examples-dialog').showModal(); $('example-category').focus();
});
$('example-category').addEventListener('change', renderExampleChoices);
$('example-preview-toggle').addEventListener('click', () => setExamplePreview($('example-preview').hidden));
$('close-examples').addEventListener('click', () => $('examples-dialog').close());
$('examples-dialog').addEventListener('close', () => { setExamplePreview(false); if (returnExampleFocus) $('example').focus(); });
$('load-example').addEventListener('click', async () => {
  if (!exampleChoice) return;
  const example = exampleChoice; returnExampleFocus = false; $('examples-dialog').close();
  if (!await replaceSource({ prompt: example.prompt })) { setExamplePreview(false); returnExampleFocus = true; $('examples-dialog').showModal(); return; }
  status(`Example loaded: ${example.title}. Choose Review my prompt when ready.`);
});
for (const id of ['offerFormat', 'offerContext', 'offerAssumptions', 'priority', 'requireVerifiedFree']) $(id).addEventListener('change', stale);
$('preset').addEventListener('change', async () => {
  const next = $('preset').value;
  if (isDirty()) {
    const answer = await askDialog({ title: 'Switch presets?', message: 'Your temporary settings are unsaved. Cancel to keep or save them, or explicitly discard them and load the selected preset.', confirm: 'Discard & switch' });
    if (!answer) { $('preset').value = selectedId; return; }
  }
  selectedId = next; renderPresets(); fillSettings(selected()?.settings ?? neutral()); stale(); status(`Loaded “${selected()?.name ?? 'Neutral settings'}”. Press Review to use these settings.`);
});
$('save').addEventListener('click', async () => {
  const p = selected(); if (!p) return saveAs();
  const before = clone(p); p.settings = effective(); p.version++; p.updatedAt = new Date().toISOString();
  if (!await persist()) Object.assign(p, before); else status(`Saved settings to “${p.name}”. Prompt text was not saved.`);
  renderPresets(); stale();
});
$('save-as').addEventListener('click', () => saveAs());
$('remember').addEventListener('click', async () => {
  const p = selected(), field = $('remember-field').value;
  if (!p) return saveAs({ ...neutral(), [field]: clone(effective()[field]) });
  const before = clone(p);
  p.settings[field] = clone(effective()[field]); p.version++; p.updatedAt = new Date().toISOString();
  if (!await persist()) Object.assign(p, before); else status(`Remembered “${$('remember-field').selectedOptions[0].textContent}” in “${p.name}”. Other temporary changes were not saved.`);
  renderPresets(); stale();
});
$('rename').addEventListener('click', async () => {
  const p = selected(), name = $('preset-name').value.trim(); if (!p) return;
  if (!name) { $('preset-name-error').textContent = 'Enter a name before renaming this preset.'; $('preset-name-error').hidden = false; $('preset-name').setAttribute('aria-invalid', 'true'); $('preset-name').focus(); return; }
  $('preset-name-error').hidden = true; $('preset-name').removeAttribute('aria-invalid');
  const before = clone(p); p.name = name.slice(0, 60); p.version++; p.updatedAt = new Date().toISOString();
  if (!await persist()) Object.assign(p, before); else status('Preset renamed. Its saved settings were preserved.'); renderPresets(); stale();
});
$('preset-name').addEventListener('input', () => { $('preset-name-error').hidden = true; $('preset-name').removeAttribute('aria-invalid'); });
$('make-default').addEventListener('click', async () => { if (!selected()) return; const before = defaultId; defaultId = selectedId; if (!await persist()) defaultId = before; else status(`“${selected().name}” is the saved default for new sessions. Temporary changes are not included.`); renderPresets(); });
$('delete-preset').addEventListener('click', async () => {
  const p = selected(); if (!p) return;
  const answer = await askDialog({ title: 'Delete this preset?', message: `Remove “${p.name}” from local preferences? The current settings can remain temporary; the prompt is unchanged.`, confirm: 'Delete preset' });
  if (!answer) return;
  const before = clone(presets), prior = defaultId, settings = effective(); presets = presets.filter(x => x.id !== p.id); if (defaultId === p.id) defaultId = ''; selectedId = '';
  if (!await persist()) { presets = before; defaultId = prior; selectedId = p.id; } else status('Preset deleted. Current settings are temporary; new sessions use the remaining default or neutral settings.'); renderPresets(); fillSettings(settings); stale();
});
window.addEventListener('pagehide', () => resetSession(false));
$('technical-details').addEventListener('toggle', refreshTechnicalData);
for (const link of document.querySelectorAll('.nav-item')) link.addEventListener('click', event => {
  if (link.getAttribute('aria-disabled') === 'true') { event.preventDefault(); status(link.getAttribute('href') === '#revision-preview' && result ? 'Build a revised prompt first to open the preview.' : 'Review a prompt first to open that step.'); goTo(result ? 'review-area' : 'draft', result ? 'review-heading' : 'prompt'); return; }
  event.preventDefault(); goTo(link.getAttribute('href').slice(1));
});
setVisible(false);
renderRefinementFlow();
updateGuidanceLevel();

function modelAssetsChanged(id, installed) {
  if (id === 'classifier') {
    resetLocalEmbedder(); taskClassifier = null; hideTaskSuggestion(); classifierStatus('');
    $('use-local-model').checked = installed;
  } else {
    resetLocalGenerator(); clearRewrite();
  }
  status(installed
    ? id === 'classifier' ? 'Task helper downloaded. Choose Review my prompt when you are ready.' : 'Writing helper downloaded. Build a preview, then choose Suggest better wording.'
    : 'Browser download removed. Your draft and saved preferences are unchanged.');
}

const tutorial = createTutorial({
  document, window,
  canOffer: () => Boolean(snapshot) && !hasSessionWork(captureWorkspace()),
  storage: PREVIEW ? {
    get: async key => ({ [key]: JSON.parse(localStorage.getItem(key) || 'null') }),
    set: async values => { for (const [key, value] of Object.entries(values)) localStorage.setItem(key, JSON.stringify(value)); },
  } : chrome.storage.local,
});
window.addEventListener('pagehide', () => tutorial.dispose());

browserHandoff = createBrowserHandoff({
  document,
  getPreview: () => ({ candidate: revisionSession.candidate, text: $('revised-prompt').value,
    usable: Boolean(revisionSession.candidate && revisionSession.candidate.text === $('revised-prompt').value && revisionSession.canUse(compositionInput())) }),
  onStatus: message => status(message),
  returnFallback: () => $('revised-prompt'),
});

const siteReminderSettings = createSiteReminderSettings({ document });
window.addEventListener('pagehide', () => siteReminderSettings.dispose());

apiAssistance = createApiAssistance({
  document, client: createNativeCompanion(), getGuidanceLevel: () => guidanceLevel,
  getInput: () => ({ ...analysisInput(), preview: revisionSession.candidate?.text ?? '', preferences: effective(),
    task: taskCorrection ? { taskId: taskCorrection.id, label: taskCorrection.description } : { taskId: result?.interpretation?.taskId ?? 'general', label: result?.interpretation?.label ?? '' } }),
  getFindings: () => snapshot && $('prompt').value.trim() ? analyzePrompt(analysisInput(), snapshot).findings ?? [] : [],
  canRewrite: () => revisionSession.canUse(compositionInput()) && !analyzePrompt({ prompt: revisionSession.candidate?.text ?? '' }, snapshot).findings.some(finding => ['help-boundary-conflict', 'length-conflict', 'rewrite-scope-conflict'].includes(finding.id)),
  onKeepDetails: ({ answers, suggestions }) => {
    rememberWizardChange();
    for (const answer of answers) revisionSession.setAnswer(answer.questionId, answer.question, answer.answer, answer.answerRole);
    // Match the newline representation of the wizard's editable text fields.
    apiSelectedInstructions.push(...suggestions.map(item => ({ ...item, text: item.text.replace(/\r\n?/g, '\n') })));
    renderRefinementFlow(); updateRevisionState();
    status(result ? 'Your AI feedback choices are kept for this draft. Build the revised prompt to include them.'
      : 'Your AI feedback choices are kept for this draft. Review your prompt, then build a revision to include them.');
    if (!result) return $('review');
    return $('refinement-workspace').hidden ? $('back-to-answers') : $('generate-revision');
  },
  onRewrite: text => {
    if (!revisionSession.canUse(compositionInput())) return false;
    rememberWizardChange(); clearRewrite();
    $('revised-prompt').value = text;
    $('revised-prompt').dispatchEvent(new Event('input', { bubbles: true }));
    status('The AI wording is in your editable preview. Read it before choosing Use or Copy.');
    return $('revised-prompt');
  },
});

// Setup is separate from the review session; opening it never clears or submits a draft.
try {
  localModelSetup = createModelSetup({
    dialog: $('model-setup-dialog'), openButton: $('model-setup-open'),
    closeButton: $('model-setup-close'), statusSummary: $('model-setup-summary'),
    models: MODEL_CATALOG, document,
    manager: {
      getStatus: id => getLocalModelStatus(id),
      install: (id, options) => browserModels.install(id, options),
      remove: id => browserModels.remove(id),
    },
    onInstalled: id => modelAssetsChanged(id, true),
    onRemoved: id => modelAssetsChanged(id, false),
  });
  void localModelSetup.refresh();
} catch (error) {
  $('model-setup-summary').textContent = 'Local AI helper setup is unavailable. Basic review still works.';
  console.error('Local model setup could not open:', error);
}

try {
  const response = await fetch('./data/reference.json');
  if (!response.ok) throw new Error('Bundled reference data could not be loaded');
  snapshot = await response.json();
  $('task-group').replaceChildren(...TASK_GROUPS.map(g => new Option(g.label, g.id))); fillTaskControls('general');
  const families = [...new Set(snapshot.models.map(m => m.family))].sort();
  for (let i = 0; i < families.length; i += 4) {
    const group = node('details', null, 'family-filter-group'); group.append(node('summary', `Families ${i + 1}–${Math.min(i + 4, families.length)}`));
    const checks = node('div', null, 'family-checks');
    for (const family of families.slice(i, i + 4)) { const label = node('label'), box = node('input'); box.type = 'checkbox'; box.dataset.family = family; box.addEventListener('change', stale); label.append(box, document.createTextNode(family)); checks.append(label); }
    group.append(checks); $('family-filters').append(group);
  }
  renderLibrary(); await readSavedPresets();
  if (PREVIEW) status('Local preview · Paste or try an example. Load into Chrome to test deliberate site capture.');
  promptEdited();
  void tutorial.offer();
} catch (error) { $('startup-error').hidden = false; $('startup-error').textContent = `${error.message}. Reload the extension or check the data import. Your draft is still editable.`; }
