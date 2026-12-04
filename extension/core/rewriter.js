/**
 * "Suggest better wording": asks a small local model to rewrite the user's own prompt more clearly,
 * then checks the result before showing it. The output is only ever a proposal the person can
 * read, edit, copy, or discard; nothing is applied automatically.
 */
import { inspectHelpIntent } from './analyze.js';

export const MAX_REWRITE_INPUT_CHARS = 2400;
const inputTooLongMessage = `The local writing model can review up to ${MAX_REWRITE_INPUT_CHARS.toLocaleString('en-US')} characters at a time. Shorten the preview or edit it manually. Your preview is unchanged.`;

export const REWRITE_SYSTEM_PROMPT = [
  'You rewrite a person\'s draft prompt so that another AI assistant can understand it better.',
  'Rules:',
  '- Keep every fact, name, number, quoted text and code exactly as written.',
  '- Do not add new facts, requirements or numbers. Do not guess missing details.',
  '- Do not answer or solve the prompt. Only rewrite it.',
  '- Keep the writer\'s own point of view ("I", "my") and keep any limits they set, such as "hints only" or "do not give the answer".',
  '- Use clear, specific, direct wording. Say what the assistant should do and what the writer wants as the result.',
  '- Output only the rewritten prompt as plain text, with no title, no explanation and no quotation marks around it.',
].join('\n');

const EXAMPLE_USER = 'Task type: debugging\nDraft:\nmy python script crashes with a keyerror';
const EXAMPLE_ASSISTANT = 'My Python script crashes with a KeyError. Please help me find out why the error happens and what in the code is likely causing it.';

export function buildRewriteMessages({ text, taskLabel = '' } = {}) {
  const draft = String(text ?? '').trim();
  if (draft.length > MAX_REWRITE_INPUT_CHARS) throw new RangeError(inputTooLongMessage);
  return [
    { role: 'system', content: REWRITE_SYSTEM_PROMPT },
    { role: 'user', content: EXAMPLE_USER },
    { role: 'assistant', content: EXAMPLE_ASSISTANT },
    { role: 'user', content: `Task type: ${taskLabel || 'general'}\nDraft:\n${draft}` },
  ];
}

/** Removes code fences, "Rewritten prompt:" style labels and wrapping quotes that small models add. */
export function cleanRewrite(raw) {
  let out = String(raw ?? '').replace(/<\|[^|]*\|>/g, '').trim();
  const fenced = out.match(/^```[a-z]*\n([\s\S]*?)\n```$/i);
  if (fenced) out = fenced[1].trim();
  out = out.replace(/^(?:here(?:'s| is)[^:\n]{0,40}:|(?:rewritten|improved|revised)\s+prompt\s*:|rewrite\s*:|prompt\s*:)\s*/i, '').trim();
  if (/^(["“])[\s\S]*(["”])$/.test(out) && !out.slice(1, -1).match(/["“”]/)) out = out.slice(1, -1).trim();
  return out;
}

const numbersIn = s => String(s).match(/\d+(?:[.,]\d+)*/g) ?? [];
const quotedIn = s => [...String(s).matchAll(/"([^"\n]+)"|“([^”\n]+)”|`([^`\n]+)`/g)].map(m => m[1] ?? m[2] ?? m[3]);
const norm = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

function missingOccurrence(original, rewritten) {
  const counts = new Map();
  for (const value of rewritten) counts.set(value, (counts.get(value) ?? 0) + 1);
  for (const value of original) {
    if (!counts.get(value)) return value;
    counts.set(value, counts.get(value) - 1);
  }
  return null;
}

/** Preserve fenced code byte-for-byte apart from the platform's line endings. */
function fencedCode(text) {
  const blocks = [];
  let open = null;
  for (const line of String(text).replaceAll('\r\n', '\n').split('\n')) {
    if (!open) {
      const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (match) open = { marker: match[1][0], size: match[1].length, info: match[2], lines: [] };
    } else {
      const close = line.match(/^ {0,3}(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === open.marker && close[1].length >= open.size) {
        blocks.push({ info: open.info, code: open.lines.join('\n') }); open = null;
      } else open.lines.push(line);
    }
  }
  return { blocks, incomplete: Boolean(open) };
}

// Conservative checks for common numeric requirements. These are not a general
// semantic-equivalence check; unsupported wording still requires human review.
const numeric = '[+-]?\\d+(?:[.,]\\d+)*';
const units = '(?:bullet\\s+points?|percentage\\s+points?|characters?|paragraphs?|sentences?|references?|citations?|examples?|options?|minutes?|seconds?|sources?|tokens?|bullets?|points?|items?|words?|pages?|hours?|days?|weeks?|months?|years?|lines?|steps?|ideas?|tasks?|dollars?|euros?|pounds?|percent|%)';
const unitKey = unit => ({ '$': 'dollar', '€': 'euro', '£': 'pound', '%': 'percent' })[unit] ?? norm(unit ?? '').replace(/^bullet points?$/, 'bullet').replace(/s$/, '').replace(/^percentage point$/, 'percent-point');
const bounds = [
  ['lte', 'at most|no more than|not more than|up to|maximum(?: of)?|(?:do not|must not|should not|don\'t|cannot|can\'t) exceed|<=|≤'],
  ['gte', 'at least|no less than|not less than|no fewer than|minimum(?: of)?|>=|≥'],
  ['lt', 'under|below|fewer than|less than|<'],
  ['gt', 'over|above|more than|greater than|>'],
  ['eq', 'exactly'],
];

function numericRequirements(text) {
  const value = norm(text), found = [], spans = [];
  const add = (match, relation, first, second, unit) => {
    const start = match.index, end = start + match[0].length;
    if (spans.some(([a, b]) => start < b && end > a)) return;
    const negated = /\b(?:not|never)(?:\s+(?:keep|use|write|make|give|be|go|remain|stay|it|this|the|response|answer|output|please)){0,5}\s*$/.test(value.slice(Math.max(0, start - 65), start));
    found.push(JSON.stringify([negated ? `not-${relation}` : relation, first, second ?? null, unitKey(unit)]));
    spans.push([start, end]);
  };
  const moneyRange = new RegExp(`\\b(?:between|from)\\s*([$€£])\\s*(${numeric})\\s*(?:and|to|[-–—])\\s*([$€£])?\\s*(${numeric})`, 'g');
  const moneyRangeUnit = match => !match[3] || match[1] === match[3] ? match[1] : `${unitKey(match[1])}:${unitKey(match[3])}`;
  for (const match of value.matchAll(moneyRange)) add(match, 'range', match[2], match[4], moneyRangeUnit(match));
  const bareMoneyRange = new RegExp(`([$€£])\\s*(${numeric})\\s*[-–—]\\s*([$€£])?\\s*(${numeric})`, 'g');
  for (const match of value.matchAll(bareMoneyRange)) add(match, 'range', match[2], match[4], moneyRangeUnit(match));
  const range = new RegExp(`\\b(?:between|from)\\s+(${numeric})\\s*(?:and|to|[-–—])\\s*(${numeric})(?:\\s*(${units})(?![a-z]))?`, 'g');
  for (const match of value.matchAll(range)) add(match, 'range', match[1], match[2], match[3]);
  const bareRange = new RegExp(`(?<![\\w.])(${numeric})\\s*[-–—]\\s*(${numeric})\\s*(${units})(?![a-z])`, 'g');
  for (const match of value.matchAll(bareRange)) add(match, 'range', match[1], match[2], match[3]);
  for (const [relation, prefixes] of bounds) {
    const currency = new RegExp(`(?<![a-z])(?:${prefixes})\\s*([$€£])\\s*(${numeric})`, 'g');
    for (const match of value.matchAll(currency)) add(match, relation, match[2], null, match[1]);
    const pattern = new RegExp(`(?<![a-z])(?:${prefixes})\\s*(${numeric})(?:\\s*(${units})(?![a-z]))?`, 'g');
    for (const match of value.matchAll(pattern)) add(match, relation, match[1], null, match[2]);
  }
  const suffix = new RegExp(`(?<![\\w.])(${numeric})\\s*(${units})\\s*(?:or\\s+(less|fewer|more)|(?:at\\s+)?(most|least)|(?:(maximum)|(minimum)))(?![a-z])`, 'g');
  for (const match of value.matchAll(suffix)) add(match, match[3] === 'more' || match[4] === 'least' || match[6] ? 'gte' : 'lte', match[1], null, match[2]);
  const quantity = new RegExp(`(?<![\\w.])(${numeric})\\s*(${units})(?![a-z])`, 'g');
  for (const match of value.matchAll(quantity)) add(match, 'eq', match[1], null, match[2]);
  const moneyQuantity = new RegExp(`([$€£])\\s*(${numeric})`, 'g');
  for (const match of value.matchAll(moneyQuantity)) add(match, 'eq', match[2], null, match[1]);
  return found;
}

/** @returns {{ok:boolean, reason?:string, warnings:string[]}} */
export function validateRewrite(original, rewritten) {
  const warnings = [];
  const a = String(original ?? ''), b = String(rewritten ?? '');
  if (!b.trim()) return { ok: false, reason: 'The model returned nothing.', warnings };
  if (b.length > Math.max(400, a.length * 4)) return { ok: false, reason: 'The suggestion was much longer than your draft, so it was not shown.', warnings };
  if (norm(a) === norm(b)) return { ok: false, reason: 'The model did not find a clearer wording.', warnings };
  const codeA = fencedCode(a), codeB = fencedCode(b);
  if (codeA.incomplete || codeB.incomplete || JSON.stringify(codeA.blocks) !== JSON.stringify(codeB.blocks)) return { ok: false, reason: 'The suggestion changed or omitted a fenced code block, so it was not shown.', warnings };
  const nb = numbersIn(b);
  const missingNumber = missingOccurrence(numbersIn(a), nb);
  if (missingNumber !== null) return { ok: false, reason: `The suggestion dropped a number from your draft (${missingNumber}), so it was not shown.`, warnings };
  const requirementsA = numericRequirements(a), requirementsB = numericRequirements(b);
  if (missingOccurrence(requirementsA, requirementsB) !== null) return { ok: false, reason: 'The suggestion changed a numeric limit, range or quantity from your draft, so it was not shown.', warnings };
  const missingQuote = quotedIn(a).find(q => !b.includes(q));
  if (missingQuote) return { ok: false, reason: 'The suggestion changed text you put in quotes or code marks, so it was not shown.', warnings };
  const before = inspectHelpIntent({ prompt: a }).helpMode, after = inspectHelpIntent({ prompt: b }).helpMode;
  if ((before === 'hints_only' || before === 'diagnosis_only') && after !== before) return { ok: false, reason: 'The suggestion lost the limit you set on how much help to give, so it was not shown.', warnings };
  if (before === 'unspecified' && (after === 'full_solution')) warnings.push('The suggestion asks for a full solution; your draft did not. Check this.');
  const added = nb.filter(n => !numbersIn(a).includes(n));
  if (added.length) warnings.push(`The suggestion contains a number that is not in your draft (${added[0]}). Check it.`);
  else if (missingOccurrence(requirementsB, requirementsA) !== null) warnings.push('The suggestion adds a numeric limit, range or quantity that was not in your draft. Check it.');
  warnings.push('A small model wrote this. Read it carefully before using it.');
  return { ok: true, warnings };
}

/**
 * @returns {Promise<{status:'proposal', text:string, warnings:string[]}|{status:'rejected'|'failed'|'cancelled', message:string}>}
 */
export async function requestRewrite({ generate, text, taskLabel, signal, onText } = {}) {
  const source = String(text ?? '').trim();
  if (!source) return { status: 'failed', message: 'There is no draft to rewrite yet.' };
  if (source.length > MAX_REWRITE_INPUT_CHARS) return { status: 'rejected', message: inputTooLongMessage };
  if (signal?.aborted) return { status: 'cancelled', message: 'Stopped. Nothing was changed.' };
  try {
    const raw = await generate(buildRewriteMessages({ text: source, taskLabel }), { signal, onText, maxNewTokens: Math.min(400, Math.ceil(source.length / 2) + 160) });
    if (signal?.aborted) return { status: 'cancelled', message: 'Stopped. Nothing was changed.' };
    const cleaned = cleanRewrite(raw);
    const verdict = validateRewrite(source, cleaned);
    if (!verdict.ok) return { status: 'rejected', message: verdict.reason };
    return { status: 'proposal', text: cleaned, warnings: verdict.warnings };
  } catch (error) {
    if (error?.name === 'AbortError' || signal?.aborted) return { status: 'cancelled', message: 'Stopped. Nothing was changed.' };
    console.error('[AI Librarian rewrite] failed:', error);
    return { status: 'failed', message: 'The writing model hit a problem. Your draft is unchanged.' };
  }
}
