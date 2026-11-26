/**
 * "Suggest better wording": asks a small local model to rewrite the user's own prompt more clearly,
 * then checks the result before showing it. The output is only ever a proposal the person can
 * read, edit, copy, or discard; nothing is applied automatically.
 */
import { inspectHelpIntent } from './analyze.js';

const MAX_INPUT_CHARS = 2400;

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
  const draft = String(text ?? '').trim().slice(0, MAX_INPUT_CHARS);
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

const numbersIn = s => (String(s).match(/\d+(?:[.,]\d+)?/g) ?? []).map(n => n.replace(/,/g, ''));
const quotedIn = s => [...String(s).matchAll(/"([^"\n]{2,})"|“([^”\n]{2,})”|`([^`\n]+)`/g)].map(m => m[1] ?? m[2] ?? m[3]);
const norm = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

/** @returns {{ok:boolean, reason?:string, warnings:string[]}} */
export function validateRewrite(original, rewritten) {
  const warnings = [];
  const a = String(original ?? ''), b = String(rewritten ?? '');
  if (!b.trim()) return { ok: false, reason: 'The model returned nothing.', warnings };
  if (b.length > Math.max(400, a.length * 4)) return { ok: false, reason: 'The suggestion was much longer than your draft, so it was not shown.', warnings };
  if (norm(a) === norm(b)) return { ok: false, reason: 'The model did not find a clearer wording.', warnings };
  if ((a.match(/```/g) ?? []).length && (a.match(/```/g) ?? []).length !== (b.match(/```/g) ?? []).length) return { ok: false, reason: 'The suggestion changed your code block, so it was not shown.', warnings };
  const nb = numbersIn(b);
  const missingNumbers = numbersIn(a).filter(n => !nb.includes(n));
  if (missingNumbers.length) return { ok: false, reason: `The suggestion dropped a number from your draft (${missingNumbers[0]}), so it was not shown.`, warnings };
  const lowerB = norm(b);
  const missingQuote = quotedIn(a).find(q => !lowerB.includes(norm(q)));
  if (missingQuote) return { ok: false, reason: 'The suggestion changed text you put in quotes or code marks, so it was not shown.', warnings };
  const before = inspectHelpIntent({ prompt: a }).helpMode, after = inspectHelpIntent({ prompt: b }).helpMode;
  if ((before === 'hints_only' || before === 'diagnosis_only') && after !== before) return { ok: false, reason: 'The suggestion lost the limit you set on how much help to give, so it was not shown.', warnings };
  if (before === 'unspecified' && (after === 'full_solution')) warnings.push('The suggestion asks for a full solution; your draft did not. Check this.');
  const added = nb.filter(n => !numbersIn(a).includes(n));
  if (added.length) warnings.push(`The suggestion contains a number that is not in your draft (${added[0]}). Check it.`);
  warnings.push('A small model wrote this. Read it carefully before using it.');
  return { ok: true, warnings };
}

/**
 * @returns {Promise<{status:'proposal', text:string, warnings:string[]}|{status:'rejected'|'failed'|'cancelled', message:string}>}
 */
export async function requestRewrite({ generate, text, taskLabel, signal, onText } = {}) {
  const source = String(text ?? '').trim();
  if (!source) return { status: 'failed', message: 'There is no draft to rewrite yet.' };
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
