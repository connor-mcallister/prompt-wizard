/**
 * Arrange the review as one set of issue-and-answer cards. This module performs
 * no review, scoring, DOM work or persistence; source records remain unchanged.
 */
const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value.trim() : '';
const priorityOf = value => Number.isFinite(value) ? value : 10;
const SUPPORTING_IDS = new Set(['learning-ownership', 'learning-evidence-gap']);
const MAX_PRIMARY_CARDS = 3;

/**
 * An active clarification owns its only editor. When it resolves, the retained
 * answer becomes one answer card in the same flow rather than a second form.
 * Skipped issues stay inspectable as supporting findings until an explicit
 * recheck; skipping is not represented as resolving the source finding.
 */
export function buildRefinementView({ analysis = {}, questions = [], answers = [], skippedQuestionIds = [] } = {}) {
  const findings = list(analysis.findings).filter(Boolean);
  const skipped = new Set(list(skippedQuestionIds));
  const questionMap = new Map();
  for (const question of list(questions)) {
    if (!text(question?.id)) continue;
    const earlier = questionMap.get(question.id);
    questionMap.set(question.id, {
      ...earlier, ...question,
      requiredForReadiness: Boolean(earlier?.requiredForReadiness || question.requiredForReadiness),
    });
  }
  const answerMap = new Map();
  for (const answer of list(answers)) {
    if (answer?.selected === false || !text(answer?.questionId) || !text(answer.answer)) continue;
    answerMap.set(answer.questionId, answer);
  }
  const cards = [], supportingFindings = [];
  const byQuestion = new Map(), supportingIds = new Set();
  const addSupporting = finding => {
    const key = finding.id ?? finding;
    if (!supportingIds.has(key)) { supportingIds.add(key); supportingFindings.push(finding); }
  };
  const includeQuestion = (question, finding = null) => {
    const id = question.id;
    if (skipped.has(id)) { if (finding) addSupporting(finding); return null; }
    let card = byQuestion.get(id);
    if (!card) {
      card = {
        id: `question-${id}`, question, answer: answerMap.get(id) ?? null,
        finding: null, relatedFindings: [], kind: id === 'help-boundary' ? 'decision' : 'clarification',
        priority: 10, order: cards.length,
      };
      byQuestion.set(id, card); cards.push(card);
    } else card.question = {
      ...card.question, ...question,
      requiredForReadiness: Boolean(card.question.requiredForReadiness || question.requiredForReadiness),
    };
    if (finding && !card.relatedFindings.some(item => item.id === finding.id)) {
      card.relatedFindings.push(finding);
      card.priority = Math.min(card.priority, priorityOf(finding.priority));
      if (!card.finding || priorityOf(finding.priority) < priorityOf(card.finding.priority)) card.finding = finding;
    }
    if (finding?.id === 'help-boundary-conflict') card.kind = 'decision';
    return card;
  };

  const seenFindings = new Set();
  findings.forEach((finding, index) => {
    const findingId = finding.id ?? `unnamed-${index}`;
    if (seenFindings.has(findingId)) return;
    seenFindings.add(findingId);
    const clarification = finding.clarification;
    const explicit = questionMap.get(clarification?.id)
      ?? [...questionMap.values()].find(question => question.findingId === finding.id)
      ?? (finding.id === 'help-boundary-conflict' ? questionMap.get('help-boundary') : null);
    const question = explicit ? {
      ...clarification, ...explicit,
      requiredForReadiness: Boolean(clarification?.requiredForReadiness || explicit.requiredForReadiness),
    } : text(clarification?.id) && text(clarification.prompt) ? clarification : null;
    if (question) {
      includeQuestion(question, finding);
      questionMap.set(question.id, question);
    } else if (SUPPORTING_IDS.has(finding.id)) addSupporting(finding);
    else cards.push({
      id: `finding-${findingId}`, finding, relatedFindings: [finding], question: null, answer: null,
      kind: finding.status === 'needs_attention' ? 'decision' : 'advisory',
      priority: priorityOf(finding.priority), order: cards.length,
    });
  });
  for (const question of questionMap.values()) if (!byQuestion.has(question.id) && !skipped.has(question.id)) includeQuestion(question);
  for (const [id, answer] of answerMap) {
    if (byQuestion.has(id)) continue;
    cards.push({
      id: `question-${id}`, finding: null, relatedFindings: [], answer,
      question: { id, prompt: text(answer.question) || 'Your added detail', answerRole: answer.answerRole ?? 'clarification', optional: true, requiredForReadiness: false },
      kind: 'answer', priority: 100, order: cards.length,
    });
  }
  const rank = card => card.kind === 'answer' ? 4 : card.question?.requiredForReadiness ? 0
    : card.relatedFindings.some(finding => finding.status === 'needs_attention') ? 1
      : card.question ? 2 : 3;
  cards.sort((a, b) => rank(a) - rank(b) || a.priority - b.priority || a.order - b.order);
  for (const card of cards) delete card.order;
  // Return detached records so a form renderer cannot edit the source analysis
  // or the caller's saved answer just by changing its presentation model.
  return structuredClone({
    cards, primaryCards: cards.slice(0, MAX_PRIMARY_CARDS), moreCards: cards.slice(MAX_PRIMARY_CARDS), supportingFindings,
    activeCount: cards.filter(card => card.kind !== 'answer').length,
    answeredCount: cards.filter(card => card.answer).length,
    retainedAnswerCount: cards.filter(card => card.kind === 'answer').length,
    requiredCount: cards.filter(card => card.question?.requiredForReadiness).length,
    moreCount: Math.max(0, cards.length - MAX_PRIMARY_CARDS),
  });
}
