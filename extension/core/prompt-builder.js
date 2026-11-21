/** Optional, user-selected details for building a prompt. No inferred facts or remote calls. */
export const PROMPT_BUILDER_VERSION = 'prompt-builder-1.1';

export const PROMPT_BUILDER_OPTIONS = [
  { id: 'goal', label: 'Clarify the goal', question: 'What should this prompt help you accomplish?', placeholder: 'For example: identify the strongest argument in my draft without rewriting it.' },
  { id: 'context', label: 'Add useful background', question: 'What background should the recipient know?', placeholder: 'Add relevant facts, material or previous attempts.' },
  { id: 'audience', label: 'Tailor it to the reader', question: 'Who is the response for, and what style or knowledge level would help?', placeholder: 'For example: a classmate new to this topic; use plain language.' },
  { id: 'format', label: 'Choose the answer format', question: 'How would you like the answer organized?', placeholder: 'Add any layout or length details you want followed.' },
  { id: 'constraints', label: 'Set limits and boundaries', question: 'What should the response include, avoid or stay within?', placeholder: 'Add relevant limits, required details or things to leave unchanged.' },
  { id: 'success', label: 'Describe a useful result', question: 'How will you check whether the response meets your goal?', placeholder: 'For example: I can explain the main idea in my own words afterward.' },
  { id: 'evidence', label: 'Ask for evidence', question: 'What sources, dates or uncertainty handling should the response use?', placeholder: 'Name the evidence you need and how unknowns should be reported.' },
];

export const FORMAT_OPTIONS = [
  { id: 'bullets', label: 'Bullet points', text: 'Organize the response as bullet points.' },
  { id: 'steps', label: 'Numbered steps', text: 'Organize the response as numbered steps.' },
  { id: 'table', label: 'A table', text: 'Organize the response in a table.' },
  { id: 'paragraphs', label: 'Short paragraphs', text: 'Organize the response in short paragraphs.' },
  { id: 'questions', label: 'One question at a time', text: 'Ask one question at a time, then wait for my answer before continuing.' },
  { id: 'custom', label: 'My own format', text: '' },
];

const optionIds = new Set(PROMPT_BUILDER_OPTIONS.map(option => option.id));
const formats = new Map(FORMAT_OPTIONS.map(option => [option.id, option]));
const valueIds = [...optionIds, 'formatDetail'];
const string = value => typeof value === 'string' ? value : '';

/** Retain editable values even while an option is off; only whitelisted fields survive. */
export function sanitizePromptBuilder(state = {}) {
  const record = state && typeof state === 'object' ? state : {};
  const sourceValues = record.values && typeof record.values === 'object' ? record.values : {};
  const selected = [...new Set((Array.isArray(record.selected) ? record.selected : []).filter(id => optionIds.has(id)))];
  const values = Object.fromEntries(valueIds.map(id => [id, string(sourceValues[id])]));
  if (!formats.has(values.format)) values.format = '';
  return { selected, values };
}

/** Compose only explicit selections with supplied details; examples never become content. */
export function buildPromptDetails(state = {}) {
  const normalized = sanitizePromptBuilder(state);
  const selected = new Set(normalized.selected);
  const value = id => normalized.values[id].trim();
  const result = { goal: '', context: '', suggestions: [] };
  for (const option of PROMPT_BUILDER_OPTIONS) {
    if (!selected.has(option.id)) continue;
    const detail = value(option.id);
    if (option.id === 'goal' || option.id === 'context') {
      result[option.id] = detail;
      continue;
    }
    let instruction = '';
    if (option.id === 'format') {
      const format = formats.get(detail);
      const custom = value('formatDetail');
      if (!format) continue;
      instruction = format.id === 'custom' ? custom ? `Response format:\n${custom}` : ''
        : [format.text, custom ? `Additional format details:\n${custom}` : ''].filter(Boolean).join('\n');
    } else if (detail) {
      const heading = { audience: 'Audience and style', constraints: 'Limits and boundaries', success: 'What a useful result should achieve', evidence: 'Evidence requirements' }[option.id];
      instruction = `${heading}:\n${detail}`;
    }
    if (instruction) result.suggestions.push({ id: `builder-${option.id}`, purpose: option.label, label: option.label, text: instruction });
  }
  return result;
}

/** Describe what the next build can include, using the same output as composition. */
export function describePromptDetails(state = {}) {
  const normalized = sanitizePromptBuilder(state);
  const selected = new Set(normalized.selected);
  const details = buildPromptDetails(normalized);
  const instructions = new Map(details.suggestions.map(item => [item.id, item.text]));
  const included = [], incomplete = [];
  const missing = {
    goal: 'Add a goal before it can be included.',
    context: 'Add background before it can be included.',
    audience: 'Describe the reader before this detail can be included.',
    constraints: 'Add a limit or boundary before it can be included.',
    success: 'Describe a useful result before it can be included.',
    evidence: 'Add evidence requirements before they can be included.',
  };
  for (const option of PROMPT_BUILDER_OPTIONS) {
    if (!selected.has(option.id)) continue;
    const text = option.id === 'goal' || option.id === 'context' ? details[option.id] : instructions.get(`builder-${option.id}`) ?? '';
    if (text) included.push({
      id: option.id, label: option.label,
      destination: option.id === 'goal' ? 'Desired outcome' : option.id === 'context' ? 'Context' : 'Selected instructions',
      text,
    });
    else incomplete.push({
      id: option.id, label: option.label,
      message: option.id === 'format'
        ? normalized.values.format === 'custom' ? 'Describe your format before it can be included.' : 'Choose an answer format before it can be included.'
        : missing[option.id],
    });
  }
  return { included, incomplete, count: included.length };
}
