import { segmentsFor } from './analyze.js';

/** Reuse the analysis boundary: supplied material and quotations are not tasks. */
export function taskRequestText(prompt) {
  return segmentsFor({ prompt }).filter(segment => /^(?:Draft|Task|Desired outcome)$/i.test(segment.section))
    .map(segment => segment.mask).join('\n');
}

// The requested deliverable must be a prompt, rather than code or a screen
// that happens to mention prompts. Keep the same rule in Review and Build.
export const PROMPT_DELIVERABLE = /^\s*(?:(?:okay|ok|well|so)[,!:.]?\s+)*(?:please\s+)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:help\s+me\s+)?(?:write|draft|generate|compose|create|rewrite|revise|refine|improve|edit|give\s+me|provide(?:\s+me(?:\s+with)?)?)\s+(?:(?!(?:function|program|script|command|shell|terminal|using|with|from|based|following|according|that|which|for|to|called|named)\b)[a-z][a-z-]*\s+){0,6}prompts?\b(?!\s+(?:parser|validator|builder|editor|input|field|dialog|box|window|handler|function|component|app|extension|plugin|library|manager|tool|wizard)\b)/i;

export function requestsPromptDeliverable(prompt) {
  return PROMPT_DELIVERABLE.test(taskRequestText(prompt));
}
