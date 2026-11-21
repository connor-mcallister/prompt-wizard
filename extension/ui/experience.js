/** Guidance detail changes presentation only; it never changes the review inputs. */
export const GUIDANCE_LEVELS = Object.freeze([
  Object.freeze({ id: 'beginner', label: 'Beginner', description: 'One next step, with more explanation when you ask.' }),
  Object.freeze({ id: 'intermediate', label: 'Intermediate', description: 'Brief explanations and examples as you go.' }),
  Object.freeze({ id: 'experienced', label: 'Experienced', description: 'Full explanations and supporting evidence.' }),
]);

export function normalizeGuidanceLevel(value) {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return GUIDANCE_LEVELS.some(level => level.id === id) ? id : 'beginner';
}

const disclosures = new WeakMap();

/**
 * Reuse every existing editor and respect a disclosure the person has opened or
 * closed. Pending native toggle events from our own .open change are ignored.
 */
export function applyGuidanceLevel(root, value) {
  const level = normalizeGuidanceLevel(value);
  root.dataset.guidanceLevel = level;
  for (const detail of root.querySelectorAll('details[data-guidance-detail]')) {
    let state = disclosures.get(detail);
    if (!state) {
      state = { expected: null, touched: detail.dataset.guidanceTouched === 'true' };
      disclosures.set(detail, state);
      const markTouched = () => { state.touched = true; detail.dataset.guidanceTouched = 'true'; };
      const summary = detail.querySelector?.('summary');
      summary?.addEventListener('click', markTouched);
      summary?.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') markTouched();
      });
      detail.addEventListener('toggle', () => {
        if (state.expected !== null && Boolean(detail.open) === state.expected) state.expected = null;
        else { state.expected = null; markTouched(); }
      });
    }
    if (state.touched) continue;
    const open = level === 'experienced';
    if (Boolean(detail.open) !== open) { state.expected = open; detail.open = open; }
  }
  return level;
}
