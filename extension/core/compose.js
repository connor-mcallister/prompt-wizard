/**
 * A deterministic, local prompt composer. It assembles one complete proposal
 * from supplied material; it never calls a model, retrieves facts, or executes
 * text contained in the prompt. The caller must preview before replacing a draft.
 */
import { inspectHelpIntent, analyzePrompt } from './analyze.js';

export const COMPOSER_VERSION = 'local-composer-1.4';

const SECTIONS = ['Task', 'Context', 'Desired outcome', 'Clarifications', 'Selected instructions', 'Help boundary', 'Output'];
const GOAL_QUESTION_IDS = ['task', 'goal', 'purpose', 'prompt-purpose'];
const strings = value => typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter(x => typeof x === 'string') : [];
const usable = text => typeof text === 'string' && text.trim().length > 0;
const unique = values => values.filter(usable).reduce((kept, text) => {
  // A previous composed section may contain several paragraphs. Do not append
  // one of those same paragraphs again when the user generates another preview.
  if (!kept.some(existing => existing.includes(text))) kept.push(text);
  return kept;
}, []);
// Remove only blank boundary lines; never strip indentation within supplied text.
const boundary = text => String(text).replace(/^(?:[ \t]*\r?\n)+/, '').replace(/(?:\r?\n[ \t]*)+$/, '');

function outsideFenceLines(source) {
  let offset = 0, fence = null;
  return source.split('\n').map(line => {
    const fenceLine = line.match(/^\s*(`{3,}|~{3,})/);
    const outside = fence === null;
    if (fenceLine) {
      if (!fence) fence = { character: fenceLine[1][0], length: fenceLine[1].length };
      else if (fenceLine[1][0] === fence.character && fenceLine[1].length >= fence.length) fence = null;
    }
    const record = { line, offset, outside: outside && !fenceLine };
    offset += line.length + 1;
    return record;
  });
}

/** Separate the old UI's appended context without interpreting code/quotes. */
export function parsePromptInput(value) {
  const source = typeof value === 'string' ? value : '';
  const markers = outsideFenceLines(source).filter(r => r.outside && /^Additional context:[ \t]*/i.test(r.line));
  if (!markers.length) return { request: source, legacyContext: [] };
  const legacyContext = markers.map((r, index) => {
    const end = markers[index + 1]?.offset ?? source.length;
    return boundary(source.slice(r.offset, end).replace(/^Additional context:[ \t]*/i, ''));
  }).filter(usable);
  return { request: boundary(source.slice(0, markers[0].offset)), legacyContext };
}

function readComposed(source) {
  if (!/^Task:\r?\n/.test(source)) return null;
  const matches = outsideFenceLines(source).filter(r => r.outside && SECTIONS.some(name => r.line.replace(/\r$/, '') === `${name}:`));
  if (matches[0]?.offset !== 0 || new Set(matches.map(r => r.line)).size !== matches.length) return null;
  const sections = {};
  matches.forEach((r, index) => {
    const name = r.line.replace(/\r$/, '').slice(0, -1);
    sections[name] = boundary(source.slice(r.offset + r.line.length + 1, matches[index + 1]?.offset ?? source.length));
  });
  return sections;
}

function normalizeRequest(request) {
  const newline = request.indexOf('\n');
  const first = newline < 0 ? request : request.slice(0, newline);
  const suffix = newline < 0 ? '' : request.slice(newline);
  const carriage = first.endsWith('\r') ? '\r' : '';
  const line = first.replace(/\r$/, '');
  // Only change a short natural-language opening. Material, indentation, code,
  // quotations and all subsequent lines remain exactly as supplied.
  if (line.length > 450 || /^\s|^[>"'`~{[]/.test(line)) return request;
  let revised = line.replace(/^(?:(?:okay|ok|hey|hello)[,!]?\s+)?(?:(?:can|could|would|will)\s+you\s+(?:please\s+)?|please\s+)/i, '');
  const promptRequest = revised.match(/^(?:give\s+me|provide(?:\s+me\s+with)?|create|write|draft|generate)\s+(?:a\s+)?(?:draft\s+)?prompt\s+(?:to\s+(?:send|submit)(?:\s+it)?\s+to|for)\s+(.+?)[?!.]?$/i);
  if (promptRequest && /\b(?:send|submit)\b/i.test(revised)) {
    revised = `Draft a prompt I can submit to ${promptRequest[1].replace(/[?!.]+$/, '')}.`;
  } else if (/^(?:give\s+me|provide(?:\s+me\s+with)?)\s+(?:a\s+)?(?:draft\s+)?prompt[?!.]?$/i.test(revised)) {
    revised = 'Draft a prompt.';
  } else if (revised !== line) {
    revised = revised.replace(/^([a-z])/, c => c.toUpperCase());
    // A question/request becomes an instruction; preserve questions elsewhere.
    if (revised.endsWith('?') && !revised.slice(0, -1).includes('?')) revised = `${revised.slice(0, -1)}.`;
  }
  return revised + carriage + suffix;
}

function isPromptDrafting(request) {
  const firstParagraph = request.split(/\r?\n\s*\r?\n/)[0];
  return /\b(?:draft|write|create|generate|give\s+me|provide(?:\s+me\s+with)?)\b[^\n]{0,80}\bprompt\b/i.test(firstParagraph)
    && !/\b(?:do\s+not|don['’]t|without)\s+(?:draft|write|create|generate)\b/i.test(firstParagraph);
}

function hasConcretePromptPurpose(request, goals, answers) {
  if (goals.some(usable)) return true;
  if (answers.some(a => GOAL_QUESTION_IDS.includes(a.questionId) && usable(a.answer))) return true;
  return /\bprompt\s+(?:that|about|to\s+(?!(?:send|submit)\b)|for\s+(?!me\b|the\s+wizard\b|chatgpt\b|gemini\b|codex\b))/i.test(request);
}

function draftingOutput(hasContext, purposeMissing) {
  return `Return one self-contained, ready-to-copy prompt${hasContext ? ' that uses the context above' : ''}.${purposeMissing ? " If the prompt's intended task is unclear, ask one focused question before drafting it." : ''}`;
}
const GENERATED_DRAFTING_OUTPUTS = [false, true].flatMap(hasContext => [false, true].map(purposeMissing => draftingOutput(hasContext, purposeMissing)));

const HELP_LEVELS = ['unspecified', 'diagnosis_only', 'hints_only', 'full_solution'];
const DEBUGGING_BLOCK = 'Identify the likely cause, propose the smallest targeted change, and describe a check that would confirm the fix. Preserve unrelated behavior.';
const DEBUG_HELP_TEXT = {
  diagnosis_only: 'Identify the likely problem and the evidence that points to it. Stop before describing a repair, a patch, corrected code, or steps for fixing it. Keep the supplied code unchanged.',
  hints_only: 'Offer one small hint or guiding question at a time, then pause for my attempt. Do not reveal the exact bug, a fix, or corrected code unless I explicitly ask for more help.',
  full_solution: 'Find the problem, explain a targeted fix, and describe a check that would confirm it. Preserve unrelated behavior.',
};
const GENERAL_HELP_TEXT = {
  diagnosis_only: 'Point out the main issue or missing information and explain the evidence. Do not supply a complete answer or rewrite; leave the work to me.',
  hints_only: 'Offer one small hint or guiding question at a time, then pause for my attempt. Do not provide a complete answer or draft unless I explicitly ask for more help.',
  full_solution: 'Complete the requested task using the context and constraints above.',
};
const DIAGNOSIS_GOAL = 'Focus on finding the bug only; do not explain how to fix it.';
const HINTS_GOAL = 'Guide my own investigation with hints only. Let me locate the problem myself; do not give away the bug or its fix.';
const SOLUTION_GOAL = 'Find the bug and explain a minimal targeted fix, with a check that would confirm it.';

function knownDebugSubject(line) {
  const subject = '((?:this|the|following|my) (?:function|code|script|program|method|component))';
  const sources = [
    `^Find the bug in ${subject} and suggest the smallest change that fixes it[.!?]?\\r?$`,
    `^Help me locate the likely problem in ${subject}\\. Do not provide a fix, corrected code, or explain repair steps\\.\\r?$`,
    `^Help me investigate ${subject} with one small hint or guiding question at a time\\. Do not reveal the exact bug, a fix, or corrected code\\.\\r?$`,
  ];
  for (const source of sources) {
    const match = line.match(new RegExp(source, 'i'));
    if (match) return match[1];
  }
  return null;
}

function knownDebugGoal(value) {
  return [DIAGNOSIS_GOAL, HINTS_GOAL, SOLUTION_GOAL].includes(value)
    || /^(?:should\s+)?focus on finding (?:the )?bug only,? but not explain how to fix it[.!]?$/i.test(value ?? '');
}

function usesDebugHelp(task, taskContext) {
  if (taskContext?.taskId === 'debugging') return true;
  const first = task.split('\n')[0];
  // Source code may be supplied for explanation or writing. Only an explicit
  // debugging request (including our recognized generated openings) uses bug
  // vocabulary; a code fence or function definition does not establish intent.
  return Boolean(knownDebugSubject(first))
    || /^(?:help me\s+)?(?:debug|troubleshoot)\b/i.test(first)
    || /\b(?:find|identify|locate|diagnose|investigate|fix|repair)\b[^.!?;\n]{0,80}\b(?:bug|defect)\b/i.test(first)
    || /\b(?:find|identify|locate|diagnose|investigate)\b[^.!?;\n]{0,60}\b(?:problem|error|issue)\b[^.!?;\n]{0,60}\b(?:code|function|script|program|method|component)\b/i.test(first)
    || /\b(?:fix|repair)\s+(?:this|the|my)\s+(?:code|function|script|program|method|component)\b/i.test(first);
}

function helpResolution(input) {
  const helpLevel = input?.resolution?.helpLevel;
  return { helpLevel: HELP_LEVELS.includes(helpLevel) ? helpLevel : 'unspecified' };
}

/** Shared local finding, not an automatic choice of which instruction should win. */
export function inspectPromptConflict(input = {}) {
  const intent = inspectHelpIntent(input);
  const required = analyzePrompt(input).readiness.requiredClarifications;
  return {
    requiresResolution: intent.conflicting,
    requiresClarification: required.length > 0,
    clarificationMessage: required.length ? 'Name what you want the recipient to do and what it should concern. Answer the task question, add a concrete goal, or edit the draft, then generate again.' : '',
    unresolvedRequirements: required,
    helpLevel: helpResolution(input).helpLevel,
    conflicts: intent.conflicting ? [{
      id: 'help-boundary-conflict', title: 'The prompt requests both limited help and a fix',
      evidence: [...intent.restrictionEvidence, ...intent.solutionEvidence],
      restrictionEvidence: intent.restrictionEvidence,
      solutionEvidence: intent.solutionEvidence,
      detail: 'Choose a help boundary or edit the conflicting instructions before using this proposal.',
    }] : [],
    intent,
  };
}

function recordReplacement(changes, section, before, after) {
  if (before === after) return after;
  changes.push({ purpose: 'Resolve the chosen help boundary', section, before, after,
    detail: `Replaced a conflicting ${section.toLowerCase()} instruction after your explicit help-level choice. The original remains in the input record.` });
  return after;
}

// Deliberately narrow transforms. Unknown custom constraints stay intact and
// blocked for review rather than dropping unrelated requirements or source code.
function resolveHelpSections(sections, resolution, changes, taskContext) {
  const level = resolution.helpLevel;
  if (level === 'unspecified') return sections;
  const out = { ...sections };
  const helpText = usesDebugHelp(out.Task, taskContext) ? DEBUG_HELP_TEXT : GENERAL_HELP_TEXT;
  const firstBreak = out.Task.indexOf('\n');
  const first = firstBreak < 0 ? out.Task : out.Task.slice(0, firstBreak);
  const suffix = firstBreak < 0 ? '' : out.Task.slice(firstBreak);
  const subject = knownDebugSubject(first);
  if (subject) {
    const revised = level === 'diagnosis_only'
      ? `Help me locate the likely problem in ${subject}. Do not provide a fix, corrected code, or explain repair steps.`
      : level === 'hints_only'
        ? `Help me investigate ${subject} with one small hint or guiding question at a time. Do not reveal the exact bug, a fix, or corrected code.`
        : `Find the bug in ${subject} and suggest the smallest change that fixes it.`;
    out.Task = recordReplacement(changes, 'Task', first, revised + (first.endsWith('\r') ? '\r' : '')) + suffix;
  }
  if (out['Selected instructions']) {
    const before = out['Selected instructions'];
    let after = before;
    for (const known of [DEBUGGING_BLOCK, ...Object.values(DEBUG_HELP_TEXT), ...Object.values(GENERAL_HELP_TEXT)]) after = after.replaceAll(known, helpText[level]);
    out['Selected instructions'] = recordReplacement(changes, 'Selected instructions', before, after);
  }
  if (knownDebugGoal(out['Desired outcome'])) {
    // Keep the supplied diagnostic-only goal verbatim when it already matches
    // the selected mode. Switching modes updates only recognized goal text.
    const alreadyDiagnostic = level === 'diagnosis_only' && ![HINTS_GOAL, SOLUTION_GOAL].includes(out['Desired outcome']);
    if (!alreadyDiagnostic) {
      const goal = level === 'diagnosis_only' ? DIAGNOSIS_GOAL : level === 'hints_only' ? HINTS_GOAL : SOLUTION_GOAL;
      out['Desired outcome'] = recordReplacement(changes, 'Desired outcome', out['Desired outcome'], goal);
    }
  }
  out['Help boundary'] = out['Help boundary']
    ? recordReplacement(changes, 'Help boundary', out['Help boundary'], helpText[level])
    : helpText[level];
  changes.push({ purpose: 'Record the explicit help level', detail: `Used your ${level.replaceAll('_', ' ')} choice; the composer did not infer this choice from schoolwork or project context.` });
  return out;
}

/**
 * @param {object} input
 * @param {string} input.prompt Original/current draft, including legacy context.
 * @param {string|string[]} [input.context] Deliberately supplied context only.
 * @param {Array<{questionId:string,question?:string,answer:string}>} [input.answers]
 * @param {Array<{id?:string,purpose?:string,text:string,selected?:boolean}>} [input.suggestions]
 * @param {{taskId?:string,summary?:string,corrected?:boolean}} [input.task]
 * @param {string} [input.goal] Explicitly supplied desired outcome, not inferred.
 * @param {{helpLevel:'unspecified'|'diagnosis_only'|'hints_only'|'full_solution'}} [input.resolution]
 * @returns {object} Complete text proposal and a reproducible change record.
 */
export function composePrompt(input = {}) {
  const sourcePrompt = typeof input.prompt === 'string' ? input.prompt : '';
  if (!sourcePrompt.trim()) throw new Error('Add a draft prompt before generating a revision.');
  const split = parsePromptInput(sourcePrompt);
  if (!split.request.trim()) throw new Error('Add the task you want help with, as well as context.');
  const previous = readComposed(split.request);
  const originalRequest = previous?.Task ?? split.request;
  const request = normalizeRequest(originalRequest);
  const changes = [];
  const limitations = [
    'Generated locally from rules and the information you supplied; no remote AI service was used.',
    'This proposal cannot infer unstated project requirements or resolve all ambiguity. Review and edit it before use.',
    'The effect of the revised wording has not been tested.',
  ];
  const unresolved = [];
  if (request !== originalRequest) changes.push({ purpose: 'Clarify the request', detail: 'Converted the short conversational opening into a direct task instruction; supplied material and constraints are retained.' });
  const answers = Array.isArray(input.answers) ? input.answers.filter(a => a && a.selected !== false && usable(a.answer)) : [];
  const isContextAnswer = answer => answer.questionId === 'context' || answer.answerRole === 'context';
  const isGoalAnswer = answer => GOAL_QUESTION_IDS.includes(answer.questionId) || ['task', 'goal'].includes(answer.answerRole);
  const context = unique([
    previous?.Context ?? '', ...split.legacyContext, ...strings(input.context),
    ...answers.filter(isContextAnswer).map(a => a.answer),
  ]).filter(text => !request.includes(text));
  const contextText = context.join('\n\n');
  if (context.length) changes.push({ purpose: 'Integrate the context', detail: 'Placed only your supplied context alongside the task in the complete prompt; no project facts were added.' });
  const goals = unique([
    previous?.['Desired outcome'] ?? '',
    ...strings(input.goal),
    ...answers.filter(isGoalAnswer).map(a => a.answer),
    input.task?.corrected && usable(input.task.summary) ? input.task.summary : '',
  ]).filter(text => !request.includes(text) && !contextText.includes(text));
  const clarifications = unique([
    previous?.Clarifications ?? '',
    ...answers.filter(a => !isContextAnswer(a) && !isGoalAnswer(a)).map(a => usable(a.question) ? `${a.question}\n${a.answer}` : a.answer),
  ]).filter(text => !request.includes(text) && !contextText.includes(text) && !goals.includes(text));
  if (goals.length || clarifications.length) changes.push({ purpose: 'Use your clarifications', detail: 'Included the desired outcome, corrected interpretation or answers you explicitly supplied.' });
  const selected = Array.isArray(input.suggestions) ? input.suggestions.filter(s => s && s.selected !== false && usable(s.text)) : [];
  const allExisting = [request, contextText, ...goals, ...clarifications, previous?.['Selected instructions'] ?? '', previous?.Output ?? ''].join('\n\n');
  const additions = unique(selected.map(s => s.text)).filter(text => !allExisting.includes(text));
  const instructions = unique([previous?.['Selected instructions'] ?? '', ...additions]);
  if (additions.length) changes.push({ purpose: 'Apply selected suggestions', detail: `Included ${additions.length} selected text block${additions.length === 1 ? '' : 's'}; unchecked suggestions were omitted.` });
  let sections = { Task: request };
  if (contextText) sections.Context = contextText;
  if (goals.length) sections['Desired outcome'] = goals.join('\n\n');
  if (clarifications.length) sections.Clarifications = clarifications.join('\n\n');
  if (instructions.length) sections['Selected instructions'] = instructions.join('\n\n');
  if (previous?.['Help boundary']) sections['Help boundary'] = previous['Help boundary'];
  const drafting = isPromptDrafting(request);
  if (previous?.Output && !(drafting && GENERATED_DRAFTING_OUTPUTS.includes(previous.Output))) sections.Output = previous.Output;
  else if (drafting) {
    const purposeMissing = !hasConcretePromptPurpose(request, goals, answers);
    sections.Output = draftingOutput(Boolean(contextText), purposeMissing);
    changes.push({ purpose: 'Specify the requested deliverable', detail: 'Made the existing request for a draft prompt explicit; this does not invent the task that prompt should accomplish.' });
  }
  if (drafting && !hasConcretePromptPurpose(request, goals, answers)) unresolved.push({
    id: 'prompt-purpose', question: 'What should the new prompt ask the tool to do?',
    detail: 'A project or tool name alone does not specify the task to be requested. The proposal asks for that detail instead of inventing one.',
  });
  const resolution = helpResolution(input);
  const sourceConflict = inspectPromptConflict(input);
  sections = resolveHelpSections(sections, resolution, changes, input.task);
  const text = Object.entries(sections).map(([name, body]) => `${name}:\n${body}`).join('\n\n');
  const remainingConflict = inspectPromptConflict({ prompt: text });
  const requiresResolution = remainingConflict.requiresResolution;
  const validation = { requiresResolution, conflicts: remainingConflict.conflicts, resolution, sourceConflicts: sourceConflict.conflicts,
    requiresClarification: remainingConflict.requiresClarification, clarificationMessage: remainingConflict.clarificationMessage, unresolvedRequirements: remainingConflict.unresolvedRequirements };
  if (validation.requiresClarification) unresolved.push({ id: 'task-clarity', question: 'What should the recipient do?', detail: validation.clarificationMessage });
  if (requiresResolution) unresolved.push({
    id: 'help-boundary-conflict', question: 'Which level of help should this prompt request?',
    detail: resolution.helpLevel === 'unspecified'
      ? 'Conflicting help instructions were preserved. Choose a help level before using this proposal.'
      : 'Some custom instructions still conflict with the chosen help level. Edit those source instructions and generate again; they were not silently removed.',
  });
  if (!changes.length) changes.push({ purpose: 'Prepare a complete prompt', detail: 'Organized the supplied task into one editable prompt without adding unsupported details.' });
  return {
    text, method: 'local_template', version: COMPOSER_VERSION, sourcePrompt,
    context: contextText, task: input.task ?? null, changes, limitations, unresolved, validation, canUse: !requiresResolution && !validation.requiresClarification,
    selectedSuggestionIds: [...new Set(selected.map(s => s.id).filter(id => typeof id === 'string'))],
    inputRecord: {
      prompt: sourcePrompt, context: strings(input.context),
      answers: answers.map(a => ({ questionId: a.questionId ?? null, question: a.question ?? null, answer: a.answer, ...(a.answerRole ? { answerRole: a.answerRole } : {}) })),
      suggestions: selected.map(s => ({ id: s.id ?? null, purpose: s.purpose ?? null, text: s.text })),
      goal: typeof input.goal === 'string' ? input.goal : '', task: input.task ?? null, resolution,
    },
  };
}
