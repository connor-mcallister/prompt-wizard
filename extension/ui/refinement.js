/** One issue, one place to answer. Callbacks update state without replacing a typing editor. */
export function renderRefinementCard(card, options = {}) {
  const doc = options.document ?? globalThis.document;
  const make = (tag, text, className) => {
    const element = doc.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const retained = card.kind === 'answer';
  const related = card.relatedFindings ?? [];
  const conflict = [card.finding, ...related].some(finding => CONFLICT_IDS.has(finding?.id));
  const root = make(retained ? 'details' : 'article', null, `refinement-card${retained ? ' retained-detail' : questionNeedsDetail(card) ? ' attention' : ''}`);
  root.dataset.refinementId = card.id;
  root.dataset.kind = card.kind;
  if (card.question) root.dataset.questionId = card.question.id;
  const question = card.question;
  const title = card.finding?.title ?? question?.title ?? (retained ? 'Your added detail' : 'Add a useful detail');
  const body = make('div', null, 'refinement-card-body');
  if (retained) root.append(make('summary', `Added: ${question?.prompt ?? card.answer?.question ?? 'your clarification'}`));
  else {
    body.append(make('h3', title));
    if (card.finding?.explanation) {
      const essential = conflict || questionNeedsDetail(card);
      body.append(make('p', card.finding.explanation.split(/(?<=[.!?])\s+/)[0], `refinement-reason ${essential ? 'guidance-essential' : 'guidance-intermediate'}`));
      body.append(make('p', card.finding.explanation, 'refinement-explanation guidance-experienced'));
      if (card.finding.action) body.append(make('p', card.finding.action, 'refinement-full-action guidance-experienced'));
    }
    const excerpt = [card.finding, ...related].flatMap(finding => finding?.evidence ?? []).find(item => typeof item?.text === 'string' && item.text.trim());
    if (excerpt) body.append(make('blockquote', excerpt.text, 'refinement-excerpt guidance-intermediate'));
    if (conflict && (options.onShowProblem || options.onResolve)) {
      const actions = make('div', null, 'conflict-actions');
      if (options.onShowProblem) {
        const show = make('button', 'Show the problem', 'secondary'); show.type = 'button';
        show.addEventListener('click', () => options.onShowProblem(card)); actions.append(show);
      }
      if (options.onResolve) {
        const resolve = make('button', 'Help me resolve it', 'primary'); resolve.type = 'button';
        resolve.addEventListener('click', () => options.onResolve(card)); actions.append(resolve);
      }
      body.append(actions);
    }
  }
  if (question && question.id !== 'help-boundary') {
    const label = make('label', question.prompt);
    const editor = make('textarea');
    editor.id = `question-${question.id}`;
    label.htmlFor = editor.id;
    editor.value = card.answer?.answer ?? '';
    editor.rows = 3;
    editor.autocomplete = 'off';
    const example = typeof question.example === 'string' ? question.example.trim() : '';
    editor.placeholder = example ? /^for example:/i.test(example) ? example : `For example: ${example}` : 'Add the detail you want included…';
    const hint = make('p', editor.value.trim() ? 'Included in your next revision.' : question.requiredForReadiness ? 'Add this detail before building a usable revision.' : 'Optional — leave blank to keep your wording.', 'helper small answer-state');
    hint.id = `${editor.id}-help`;
    editor.setAttribute('aria-describedby', hint.id);
    editor.addEventListener('input', () => {
      options.onAnswer?.(question, editor.value, card);
      hint.textContent = editor.value.trim() ? 'Added. Build your revised prompt when ready.' : question.requiredForReadiness ? 'Add this detail before building a usable revision.' : 'Optional — leave blank to keep your wording.';
    });
    body.append(label, editor, hint);
    const skip = make('button', retained ? 'Remove this detail' : 'Skip this point', 'quiet refinement-skip');
    skip.type = 'button';
    skip.addEventListener('click', () => retained ? options.onRemove?.(question, card) : options.onSkip?.(question, card));
    body.append(skip);
  } else if (card.kind === 'decision' && options.helpLevelField) {
    body.append(options.helpLevelField);
  } else if (card.finding?.action) {
    body.append(make('p', card.finding.action, 'refinement-action'));
    if (options.onEditDraft && !(conflict && (options.onShowProblem || options.onResolve))) {
      const edit = make('button', 'Edit my draft', 'text-button');
      edit.type = 'button'; edit.addEventListener('click', options.onEditDraft); body.append(edit);
    }
  }
  if (options.createDetails && related.length) {
    const details = options.createDetails(related);
    details.dataset.guidanceDetail = 'true';
    body.append(details);
  }
  root.append(body);
  return root;
}

const questionNeedsDetail = card => Boolean(card.question?.requiredForReadiness);
const CONFLICT_IDS = new Set(['help-boundary-conflict', 'rewrite-scope-conflict', 'rewrite-conflict', 'length-conflict']);

/** Preserve explicit choices while refreshed suggestions remain unchecked. */
export function mergeSuggestionState(definitions = [], previousDefinitions = [], states = [], { restoreExact = false } = {}) {
  const saved = new Map(states.filter(item => item?.id).map(item => [item.id, item]));
  const previous = new Map(previousDefinitions.filter(item => item?.id).map(item => [item.id, item]));
  const seen = new Set();
  const next = [];
  for (const definition of definitions) {
    if (!definition?.id || seen.has(definition.id) || restoreExact && !saved.has(definition.id)) continue;
    seen.add(definition.id);
    const state = saved.get(definition.id);
    next.push({ ...structuredClone(definition), previouslySelected: restoreExact && definition.previouslySelected === true, selected: state?.selected ?? false, editedText: state?.text ?? definition.text ?? '' });
  }
  if (!restoreExact) for (const [id, state] of saved) {
    if (!state.selected || seen.has(id)) continue;
    const definition = previous.get(id) ?? { id, purpose: 'Your selected instruction', text: state.text ?? '', reason: 'An instruction you explicitly selected earlier.' };
    seen.add(id);
    next.push({ ...structuredClone(definition), previouslySelected: true, selected: true, editedText: state.text ?? definition.text ?? '' });
  }
  return restoreExact ? next : next.sort((a, b) => Number(b.selected) - Number(a.selected));
}
