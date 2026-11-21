/** A readable account of the current preview's availability, never its original flags. */
const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value.trim() : '';
const unique = values => [...new Set(values.filter(Boolean))];

function excerpts(values, preview) {
  return unique(list(values).map(value => {
    if (typeof value === 'string') return preview.includes(value) ? text(value) : '';
    if (!value || typeof value !== 'object') return '';
    // A redacted excerpt deliberately differs from the source. Never fall back
    // to matchText here, since it can still contain the original sensitive value.
    if (value.redacted === true) return text(value.text);
    const whole = text(value.text), match = text(value.matchText);
    return whole && preview.includes(whole) ? whole : match && preview.includes(match) ? match : '';
  }));
}

/**
 * @param {object|null} candidate RevisionSession candidate with current text and validation.
 * @param {{stale?:boolean}} options Source-input staleness, distinct from editing the preview.
 * @returns {{canUse:boolean,reason:string,summary:string,conflicts:Array}}
 */
export function explainPreviewState(candidate, { stale = false } = {}) {
  const preview = typeof candidate?.text === 'string' ? candidate.text : '';
  const validation = candidate?.previewValidation ?? candidate?.record?.validation ?? {};
  const state = (reason, summary, conflicts = []) => ({ canUse: reason === 'none', reason, summary, conflicts });
  if (!preview.trim()) return state('empty', candidate ? 'The preview is empty. Add text or build it again.' : 'Build a revised prompt first.');
  if (stale) return state('stale', 'Your draft or answers changed. Build the revised prompt again before using or copying it.');
  if (validation.requiresClarification) return state('clarification', text(validation.clarificationMessage) || 'State what you want the recipient to do and what it should concern before using this preview.');
  if (validation.requiresResolution) {
    const seen = new Set();
    const conflicts = list(validation.conflicts).map(conflict => {
      const helpConflict = conflict?.id === 'help-boundary-conflict';
      return {
        title: text(conflict?.title) || 'Conflicting instructions in the current preview',
        restrictions: excerpts(conflict?.restrictionEvidence ?? (helpConflict ? validation.intent?.restrictionEvidence : []), preview),
        requests: excerpts(conflict?.solutionEvidence ?? (helpConflict ? validation.intent?.solutionEvidence : []), preview),
      };
    }).filter(conflict => {
      const key = JSON.stringify(conflict);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    const helpConflict = list(validation.conflicts).some(conflict => conflict?.id === 'help-boundary-conflict');
    const hints = validation.intent?.helpMode === 'hints_only';
    const summary = helpConflict
      ? `The current preview still asks for both ${hints ? 'hints' : 'limited help'} and a full answer or fix. Edit one of the conflicting instructions below.`
      : 'Conflicting instructions remain in the current preview. Edit the conflicting wording below.';
    return state('conflict', summary, conflicts);
  }
  const edited = candidate?.previewValidation != null || typeof candidate?.record?.text === 'string' && candidate.text !== candidate.record.text;
  return state('none', edited ? 'Your edited preview is ready to use or copy.' : 'Ready to use or copy. Your original is still available.');
}
