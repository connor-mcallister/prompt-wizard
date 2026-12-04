/** Static orientation only: these steps never run a review or change a draft. */
export const TUTORIAL_KEY = 'promptWizardTutorialV1';
export const TUTORIAL_STEPS = Object.freeze([
  { id: 'draft', title: 'Start with your own words',
    description: 'Paste a request or choose Try an example. Capture brings in an unsent draft from ChatGPT or Gemini; opening the wizard does not read your draft.',
    selectors: ['#prompt', '#draft-panel > summary', '[data-flow-step="draft"]'],
    futureDescription: 'Open Your draft to paste, edit or try an example. Capture brings in an unsent draft from ChatGPT or Gemini only after you choose it.' },
  { id: 'review', title: 'Ask for a local review',
    description: 'Review my prompt checks for unclear or conflicting directions. It does not send your prompt to an AI service.',
    selectors: ['#review', '#draft-panel > summary', '[data-flow-step="draft"]'],
    futureDescription: 'Open Your draft, then choose Review my prompt. It checks for unclear or conflicting directions without sending to an AI service.' },
  { id: 'refine', title: 'Work through one point',
    description: 'Each flagged point explains what needs attention and gives you a place to answer. Use Back and Next. Keep only the details that help.',
    selectors: ['#refinement-cards', '.nav-item[href="#review-area"]', '[data-flow-step="refine"]'],
    futureDescription: 'After Review, the Refine step shows one flagged point at a time, with a place to answer. Back and Next help you work through the useful details.' },
  { id: 'preview', title: 'Read it before using it',
    description: 'Build combines the details you kept. Read or edit the temporary preview. Use changes your draft and Copy takes the wording as shown. The wizard asks before rebuilding over your edits.',
    selectors: ['#revision-preview', '.nav-item[href="#revision-preview"]', '[data-flow-step="preview"]'],
    futureDescription: 'After refining, choose Build revised prompt. Read or edit the temporary preview, then choose Use or Copy. The wizard asks before rebuilding over your edits.' },
  { id: 'tools', title: 'Keep extras within reach',
    description: 'Optional tools keeps extras out of the main flow. Choose More tools and references if needed, then Review preferences for the optional Site reminder.',
    selectors: ['#optional-tools-button'] },
  { id: 'helpers', title: 'Add AI help when you want it',
    description: 'Local AI helpers run downloaded models here. Connect AI service uses your own API account and asks before sending. Open in an AI chat takes your preview to a website where you choose when to send.',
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
