import { composePrompt, inspectPromptConflict } from './compose.js';

const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));
const stable = value => Array.isArray(value) ? value.map(stable)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
    : value;
const signature = value => JSON.stringify(stable(value));

function mergeAnswers(inputAnswers, stagedAnswers) {
  const answers = new Map();
  for (const item of [...(Array.isArray(inputAnswers) ? inputAnswers : []), ...stagedAnswers]) {
    if (!item || item.selected === false || !String(item.answer ?? '').trim()) continue;
    const questionId = String(item.questionId ?? item.id ?? '').trim();
    const question = String(item.question ?? '');
    const answer = String(item.answer);
    // A later editable answer replaces the same question instead of appending it.
    const key = questionId || signature([question, answer]);
    answers.set(key, { questionId, question, answer, ...(item.answerRole ? { answerRole: item.answerRole } : {}) });
  }
  return [...answers.values()];
}

function uniqueSuggestions(value) {
  const entries = new Map();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || item.selected === false || !String(item.text ?? '').trim()) continue;
    const suggestion = { id: String(item.id ?? ''), purpose: String(item.purpose ?? ''), text: String(item.text) };
    const key = suggestion.id || signature([suggestion.purpose, suggestion.text]);
    entries.set(key, suggestion);
  }
  return [...entries.values()];
}

/**
 * In-memory revision proposal state. It performs no I/O and never changes a draft.
 * The caller owns the source prompt, original/Undo history, DOM and persistence.
 * generate() reads current inputs; only consume() releases a proposal for use.
 */
export class RevisionSession {
  constructor() {
    this._answers = new Map();
    this.candidate = null;
  }

  setAnswer(id, question, answer, answerRole = null) {
    const questionId = String(id ?? '').trim();
    if (!questionId) throw new Error('A question ID is required to stage an answer.');
    if (!String(answer ?? '').trim()) this._answers.delete(questionId);
    else this._answers.set(questionId, { questionId, question: String(question ?? ''), answer: String(answer), ...(answerRole ? { answerRole } : {}) });
    return this;
  }

  removeAnswer(id) {
    this._answers.delete(String(id ?? '').trim());
    return this;
  }

  getAnswers() {
    return [...this._answers.values()].map(copy);
  }

  capture() {
    return { answers: this.getAnswers(), candidate: copy(this.candidate) };
  }

  restore(snapshot = {}) {
    this.reset();
    for (const answer of snapshot.answers ?? []) this.setAnswer(answer.questionId, answer.question, answer.answer, answer.answerRole);
    this.candidate = copy(snapshot.candidate ?? null);
    return this;
  }

  _source(input = {}) {
    return {
      prompt: String(input.prompt ?? ''),
      context: Array.isArray(input.context) ? input.context.map(String) : String(input.context ?? ''),
      goal: String(input.goal ?? ''),
      task: copy(input.task ?? null),
      resolution: copy(input.resolution ?? { helpLevel: 'unspecified' }),
      suggestions: uniqueSuggestions(input.suggestions),
      answers: mergeAnswers(input.answers, this.getAnswers()),
    };
  }

  generate(input = {}) {
    const source = this._source(input);
    const record = composePrompt(source);
    this.candidate = { text: record.text, record, sourceSignature: signature(source), applied: false };
    return this.candidate;
  }

  isStale(input = {}) {
    return Boolean(this.candidate && this.candidate.sourceSignature !== signature(this._source(input)));
  }

  canUse(input = {}) {
    const validation = this.candidate?.previewValidation ?? this.candidate?.record.validation;
    return Boolean(this.candidate?.text.trim() && !validation?.requiresResolution && !validation?.requiresClarification && !this.isStale(input));
  }

  editCandidate(text) {
    if (!this.candidate) throw new Error('Generate a revised prompt before editing it.');
    this.candidate.text = String(text ?? '');
    this.candidate.previewValidation = inspectPromptConflict({ prompt: this.candidate.text });
    return this.candidate;
  }

  consume(input = {}) {
    if (!this.candidate) throw new Error('Generate a revised prompt before using it.');
    if (this.isStale(input)) throw new Error('Revision inputs changed. Generate the revised prompt again before using it.');
    const validation = this.candidate.previewValidation ?? this.candidate.record.validation;
    if (validation?.requiresResolution) throw new Error('Resolve the conflicting instructions before using this revision.');
    if (!this.candidate.text.trim()) throw new Error('The revised prompt is empty. Add text or generate it again.');
    if (validation?.requiresClarification) throw new Error(validation.clarificationMessage || 'Clarify the intended task before using this revision.');
    const text = this.candidate.text;
    this.candidate.applied = true;
    this.reset();
    return text;
  }

  reset() {
    this._answers.clear();
    this.candidate = null;
  }
}
