/** Presentation only: keep the current point and next action tied to existing state. */
const cardList = cards => Array.isArray(cards) ? cards.filter(card => card && typeof card.id === 'string' && card.id.trim()) : [];

export function guidedCardState(cards = [], currentId = null) {
  const records = cardList(cards);
  const pointIds = records.filter(card => !['answer', 'builder', 'options'].includes(card.kind)).map(card => card.id);
  const retainedIds = records.filter(card => card.kind === 'answer').map(card => card.id);
  const resolvedId = pointIds.includes(currentId) ? currentId : pointIds[0] ?? null;
  const index = resolvedId === null ? -1 : pointIds.indexOf(resolvedId);
  return {
    pointIds, retainedIds, currentId: resolvedId, index, count: pointIds.length,
    hasPrevious: index > 0,
    hasNext: index >= 0 && index < pointIds.length - 1,
  };
}

/** Moving between points does not answer, skip or resolve a finding. */
export function adjacentPointId(cards = [], currentId = null, direction = 1) {
  const state = guidedCardState(cards, currentId);
  if (!state.count) return null;
  const step = direction === 'previous' ? -1 : direction === 'next' ? 1
    : typeof direction === 'number' && Number.isFinite(direction) ? Math.sign(direction) : 0;
  const nextIndex = Math.max(0, Math.min(state.count - 1, state.index + step));
  return state.pointIds[nextIndex];
}

/** No new analysis, validity judgment or model evidence is inferred here. */
export function explainJourney({ hasDraft = false, reviewed = false, previewReason = null, hasCandidate = false, pointCount = 0, requiredCount = 0 } = {}) {
  const describe = (stage, title, detail) => ({ stage, title, detail });
  if (hasCandidate) {
    if (previewReason === 'stale') return describe('refine', 'Build again with your latest details',
      'Your details changed. Build the revised prompt again, then check the new preview before using or copying it.');
    if (previewReason === 'conflict') return describe('preview', 'Resolve the conflict in this preview',
      'Edit one of the conflicting instructions shown below, or return to the flagged point and build again. Use and Copy become available when the current conflict is cleared.');
    if (previewReason === 'clarification') return describe('preview', 'Make the requested task clear',
      'State what the recipient should do and what it should concern in the preview, or add the missing detail and build again.');
    if (previewReason === 'empty') return describe('preview', 'Add text to your preview',
      'The preview is empty. Add the prompt you want to use here, or build it again from your draft and answers.');
    if (previewReason === 'none') return describe('preview', 'Check your revised prompt',
      'Read and edit the preview. Use replaces your draft; Copy copies this exact text. You decide what to keep.');
    return describe('preview', 'Check your preview',
      'Read the current preview and its availability message below. Follow that message before using or copying the text.');
  }
  if (!reviewed) return hasDraft
    ? describe('draft', 'Review your draft', 'Choose Review my prompt to check this draft with local wording rules.')
    : describe('draft', 'Start with a draft', 'Paste a request or try the example, then choose Review my prompt.');
  if (requiredCount > 0) return describe('refine', 'Add the missing task detail',
    'Answer the highlighted question so the prompt says what you want. Then build your revised prompt; other refinements can wait.');
  if (pointCount > 0) return describe('refine', 'Consider one point at a time',
    'Add a useful detail or move to the next point. Leave optional points blank if you prefer; resolve flagged conflicts before using a revision. Build when you are ready.');
  return describe('refine', 'Choose what to keep',
    'No further points are shown by these local checks. Build a preview with your added details, or keep your draft. This does not mean the request is complete or verified.');
}
