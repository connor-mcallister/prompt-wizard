import { guidedCardState } from '../core/guidance.js';

/** Reopen existing stages before focusing a recovery or navigation target. */
export function revealAndFocus(target, behavior = 'auto') {
  for (let parent = target.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior, block: 'start' });
}

/** Move between existing editors. Navigation neither reviews nor rebuilds them. */
export function showGuidedPoint({ cards = [], currentId = null, container, counter, previous, next, build, focus = false, guidanceLevel = 'intermediate' }) {
  const state = guidedCardState(cards, currentId);
  let current = null;
  for (const element of container.children) {
    element.hidden = element.dataset.refinementId !== state.currentId;
    if (!element.hidden) current = element;
  }
  counter.textContent = state.count ? `Point ${state.index + 1} of ${state.count}` : 'Ready to preview your wording';
  previous.disabled = !state.hasPrevious;
  previous.hidden = state.count < 2;
  next.hidden = !state.hasNext;
  build.classList.toggle('primary', !state.hasNext);
  build.classList.toggle('secondary', state.hasNext);
  if (focus) {
    const editor = current?.querySelector('textarea, select');
    const target = guidanceLevel === 'beginner' && editor?.id === 'help-level' ? current.querySelector('button') ?? current : editor ?? current ?? build;
    if (target === current) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  return state;
}
