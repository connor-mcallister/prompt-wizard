/** Static orientation only: these steps never run a review or change a draft. */
export const TUTORIAL_KEY = 'promptWizardTutorialV1';
export const TUTORIAL_STEPS = Object.freeze([
  { id: 'draft', title: 'Start with your own words',
    description: 'Paste a request here, or choose Try an example. Rough wording is fine. This tour leaves your draft unchanged.',
    selectors: ['#prompt', '#draft-panel > summary', '[data-flow-step="draft"]'],
    futureDescription: 'Your draft is kept in this section. Open it whenever you want to edit your wording, or choose Try an example for practice.' },
  { id: 'review', title: 'Ask for a local review',
    description: 'Review my prompt checks for unclear or conflicting directions. It does not send your prompt to an AI service.',
    selectors: ['#review', '#draft-panel > summary', '[data-flow-step="draft"]'],
    futureDescription: 'Open Your draft, then choose Review my prompt. It checks for unclear or conflicting directions without sending to an AI service.' },
  { id: 'refine', title: 'Work through one point',
    description: 'Each flagged point explains what needs attention and gives you a place to answer. Use Back and Next. Keep only the details that help.',
    selectors: ['#refinement-cards', '.nav-item[href="#review-area"]', '[data-flow-step="refine"]'],
    futureDescription: 'After Review, the Refine step shows one flagged point at a time, with a place to answer. Back and Next help you work through the useful details.' },
  { id: 'preview', title: 'Read it before using it',
    description: 'Build revised prompt combines your choices. Read and edit it. Use replaces your draft; Copy keeps it. Open in an AI chat lets you paste and send on a website.',
    selectors: ['#revision-preview', '.nav-item[href="#revision-preview"]', '[data-flow-step="preview"]'],
    futureDescription: 'After refining, choose Build revised prompt. Read and edit it in Preview. Use replaces the draft; Copy keeps it. Open in an AI chat lets you paste and send on a website.' },
  { id: 'tools', title: 'Keep extras within reach',
    description: 'Optional tools holds extra prompt details, saved review preferences and source explanations. Your guidance level controls how much explanation you see.',
    selectors: ['#optional-tools-button'] },
  { id: 'helpers', title: 'Add AI help when you want it',
    description: 'Set up local AI helpers adds models that run on this computer. Connect AI service uses your own API account. Both are optional; the basic review is ready now.',
    selectors: ['.model-setup-home', '#model-setup-open'] },
]);

export function cleanTutorialPreference(value) {
  if (!value || value.schemaVersion !== 1) return { schemaVersion: 1, dismissed: false, completed: false };
  const completed = value.completed === true;
  return { schemaVersion: 1, dismissed: completed || value.dismissed === true, completed };
}

/** Place a popup next to its target, while keeping it inside the visible viewport. */
export function tutorialPosition(target, size, viewport) {
  const margin = 16, gap = 14;
  const leftEdge = Number(viewport.left ?? 0), topEdge = Number(viewport.top ?? 0);
  const width = Math.max(1, Number(viewport.width) || 1), height = Math.max(1, Number(viewport.height) || 1);
  const cardWidth = Math.min(Math.max(1, Number(size.width) || 1), Math.max(1, width - margin * 2));
  const cardHeight = Math.min(Math.max(1, Number(size.height) || 1), Math.max(1, height - margin * 2));
  const clamp = (value, start, end) => Math.max(start, Math.min(value, Math.max(start, end)));
  const minLeft = leftEdge + Math.min(margin, width / 4), minTop = topEdge + Math.min(margin, height / 4);
  const maxLeft = leftEdge + width - margin - cardWidth, maxTop = topEdge + height - margin - cardHeight;
  let side = 'center', left = leftEdge + (width - cardWidth) / 2, top = topEdge + (height - cardHeight) / 2;
  if (target) {
    const bottom = Number(target.bottom ?? target.top + target.height), right = Number(target.right ?? target.left + target.width);
    left = Number(target.left) + (Number(target.width) - cardWidth) / 2;
    if (bottom + gap + cardHeight <= topEdge + height - margin) { top = bottom + gap; side = 'below'; }
    else if (Number(target.top) - gap - cardHeight >= minTop) { top = Number(target.top) - gap - cardHeight; side = 'above'; }
    else if (right + gap + cardWidth <= leftEdge + width - margin) { left = right + gap; top = Number(target.top); side = 'right'; }
    else if (Number(target.left) - gap - cardWidth >= minLeft) { left = Number(target.left) - gap - cardWidth; top = Number(target.top); side = 'left'; }
  }
  return { left: clamp(left, minLeft, maxLeft), top: clamp(top, minTop, maxTop), side };
}
