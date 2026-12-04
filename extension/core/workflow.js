import { sanitizePreferences } from './review.js';

const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;

/** Only inputs to a review, never an edited proposal or a hidden inferred profile. */
export function comparisonSignature(input = {}) {
  return JSON.stringify(stable({
    prompt: String(input.prompt ?? ''), context: String(input.context ?? ''), goal: String(input.goal ?? ''),
    answers: copy(input.answers ?? []), helpLevel: input.helpLevel ?? 'unspecified',
    // Match the selected, nonblank instruction input used by prompt analysis.
    // Unchecked editors and preview-only edits are not comparison inputs.
    suggestions: (input.suggestions ?? []).filter(item => item && item.selected !== false && typeof item.text === 'string' && item.text.trim())
      .map(item => item.text.trim()),
    task: copy(input.task ?? null), preferences: sanitizePreferences(input.preferences),
    product: input.product ?? 'unknown', currentModel: input.currentModel ?? '',
    preset: copy(input.preset ?? null),
  }));
}

/** Replacement is a new source; ordinary editing deliberately does not call this. */
export function newDraftWorkspace(previous = {}, source = {}) {
  return {
    ...copy(previous), prompt: String(source.prompt ?? ''), context: '', goal: '', helpLevel: 'unspecified',
    taskCorrection: null, capturedContext: copy(source.capturedContext ?? null),
    product: source.product ?? 'unknown', currentModel: '',
    revision: { answers: [], candidate: null }, suggestions: [], suggestionDefinitions: [], apiSelectedInstructions: [],
    currentPointId: null, skippedQuestionIds: [], questionIds: [], questionDefinitions: [],
    promptBuilder: { selected: [], values: {} },
    reviewResult: null, analysis: null, reviewedAnalysisInput: null, reviewedComparison: null,
  };
}

export function hasSessionWork(state = {}) {
  return Boolean(String(state.prompt ?? '').trim() || String(state.context ?? '').trim() || String(state.goal ?? '').trim() || String(state.originalPrompt ?? '').trim() || state.hasHistory
    || Object.values(state.promptBuilder?.values ?? {}).some(value => typeof value === 'string' && value.trim())
    || state.revision?.candidate || state.revision?.answers?.length || state.apiSelectedInstructions?.length || state.helpLevel && state.helpLevel !== 'unspecified');
}
