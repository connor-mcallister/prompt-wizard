import { analyzePrompt, segmentsFor } from './analyze.js';

/** Narrow edits to a preview, never a source draft or an inferred choice. */
export const CONFLICT_GUIDANCE_VERSION = 'conflict-guidance-1.0';

const solutionClause = /^(?:also\s+)?(?:(?:provide|give(?:\s+me)?|show(?:\s+me)?|supply|return|write)\s+(?:(?:the|a)\s+)?(?:corrected\s+code|(?:complete|full|worked)\s+(?:solution|answer))(?:\s+now)?(?:\s+and\s+explain\s+how\s+to\s+fix\s+it)?|explain\s+how\s+to\s+fix\s+(?:it|the\s+(?:code|function|bug))|(?:fix|repair)\s+(?:this|the|my)\s+(?:code|function|bug))$/i;
const restrictionClause = /^(?:(?:give|provide|offer)\s+(?:me\s+)?hints?\s+only|hints?\s+only|(?:do\s+not|don['’]t)\s+(?:provide|give|show)\s+(?:me\s+)?(?:the\s+)?corrected\s+code)$/i;
const lengthClause = /^(?:(?:keep|make)\s+(?:the|your)\s+(?:response|answer|reply)\s+(?:under|below|at\s+most|no\s+more\s+than|over|above|at\s+least|between)\s+\d+(?:\s*(?:and|-)\s*\d+)?\s+words(?:,\s*but\s+write\s+at\s+least\s+\d+\s+words)?|write\s+(?:at\s+least|at\s+most|under|over|between)\s+\d+(?:\s*(?:and|-)\s*\d+)?\s+words)$/i;

const clauseBody = segment => segment.text.trim().replace(/[.!?;]$/, '').trim();
const hasFinding = (analysis, kind) => analysis.findings.some(finding => finding.id === kind);

function edited(source, edits) {
  let output = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) output = output.slice(0, edit.start) + edit.after + output.slice(edit.end);
  return output;
}

/**
 * Returns a complete, reviewable edit only when the selected narrow repair can
 * clear this kind of current conflict. Otherwise the entire original is kept.
 */
export function proposeConflictEdit({ text, choice, kind = 'help-boundary-conflict' } = {}) {
  const original = typeof text === 'string' ? text : '';
  const manual = message => ({ supported: false, text: original, changes: [], message });
  if (!original.trim()) return manual('Add text to the preview before choosing a conflict edit.');
  if (!['help-boundary-conflict', 'length-conflict'].includes(kind)) return manual('This issue needs a manual edit. Your preview has been kept unchanged.');
  const initial = analyzePrompt({ prompt: original });
  if (!hasFinding(initial, kind)) return manual('The current preview has no matching conflict for this action. Your text has been kept unchanged.');
  const segments = segmentsFor({ prompt: original });
  let edits;
  if (kind === 'help-boundary-conflict') {
    if (!['hints_only', 'diagnosis_only', 'full_solution'].includes(choice)) return manual('Choose the intended level of help first. Your preview has been kept unchanged.');
    if (choice !== 'full_solution' && initial.learningIntent.helpMode !== choice) return manual('Choose this help level and build the preview first, or edit the boundary manually. Your preview has been kept unchanged.');
    const pattern = choice === 'full_solution' ? restrictionClause : solutionClause;
    edits = segments.filter(segment => pattern.test(clauseBody(segment))).map(segment => ({
      start: segment.start, end: segment.end, before: original.slice(segment.start, segment.end), after: '',
      detail: choice === 'full_solution' ? 'Remove a standalone limited-help instruction for your chosen full-answer request.' : 'Remove a standalone request for a solution while keeping your chosen help boundary.',
    }));
  } else {
    const maxWords = choice && typeof choice === 'object' ? choice.maxWords : null;
    if (!Number.isSafeInteger(maxWords) || maxWords < 1) return manual('Enter a positive whole-number word limit first. Your preview has been kept unchanged.');
    const matching = segments.filter(segment => lengthClause.test(clauseBody(segment)));
    edits = matching.map((segment, index) => ({
      start: segment.start, end: segment.end, before: original.slice(segment.start, segment.end),
      after: index === 0 ? `Keep the response to at most ${maxWords} words.` : '',
      detail: index === 0 ? `Use the ${maxWords}-word maximum you chose.` : 'Remove another standalone word-limit instruction.',
    }));
  }
  if (!edits.length) return manual('These instructions include wording the local helper cannot safely separate. Show the problem and edit it manually; your preview has been kept unchanged.');
  const result = edited(original, edits);
  if (hasFinding(analyzePrompt({ prompt: result }), kind)) return manual('Some conflicting or combined instructions still need your judgment. Show the problem and edit it manually; your preview has been kept unchanged.');
  return {
    supported: true, text: result,
    changes: edits.map(({ before, after, detail }) => ({ before, after, detail })),
    message: kind === 'help-boundary-conflict' ? 'Review this proposed wording change before using the preview. Other flagged points may remain.' : 'Review the chosen word limit in this preview. Other flagged points may remain.',
  };
}
