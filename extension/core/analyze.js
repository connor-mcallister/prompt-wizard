/** Local prompt checks linked to adapted rubric lenses, never product/model grades. */
import { evaluateRefinement } from './refine.js';
import { evaluateRiskChecks, redactSensitiveFindingEvidence } from './risk-checks.js';
import { evaluateCriteriaCoverage, summarizeCriteriaCoverage } from './criteria-policy.js';
import { buildDepthContext } from './depth-support.js';
import { evaluateTechnicalDepth } from './technical-depth.js';
import { evaluateEverydayDepth } from './everyday-depth.js';
export const ANALYSIS_VERSION = 'prompt-analysis-3.0';

const trimSpan = (source, start, end) => {
  while (start < end && /\s/.test(source[start])) start++;
  while (end > start && /\s/.test(source[end - 1])) end--;
  return { text: source.slice(start, end), start, end };
};
const blank = text => text.replace(/[^\n]/g, ' ');

/** Restrict checks to user-authored prose; code, inline quotations and examples are not instructions. */
function proseSegments(value, origin = 'prompt', initialSection = 'Draft') {
  const source = String(value ?? '');
  const out = [];
  let offset = 0, section = initialSection, fence = null, codeDepth = 0, material = false;
  for (const rawLine of source.split('\n')) {
    const lineStart = offset;
    offset += rawLine.length + 1;
    const heading = rawLine.match(/^\s*(Task|Context|Additional context|Desired outcome|Clarifications|Selected instructions|Help boundary|Output):\s*\\?\s*$/i);
    if (heading && !fence && !codeDepth) { section = heading[1]; material = false; continue; }
    if (!fence && !codeDepth && /^\s*(?:Text|Source|Passage|Article|Quoted material|Data|Code|Document|Input|Example|Material):/i.test(rawLine)) { material = true; continue; }
    const fenceLine = rawLine.match(/^\s*(`{3,}|~{3,})/);
    if (fenceLine) {
      if (!fence) fence = { character: fenceLine[1][0], length: fenceLine[1].length };
      else if (fenceLine[1][0] === fence.character && fenceLine[1].length >= fence.length) fence = null;
      continue;
    }
    if (material || fence || /^\s*>/.test(rawLine)) continue;
    const startsCode = /^\s*(?:function\s+\w+\s*\(|(?:export\s+)?(?:async\s+)?function\b|(?:const|let|var)\s+\w+\s*=|(?:class|interface)\s+\w+|(?:for|while|if)\s*\(|return\b.*;\s*$|[{}]\s*;?\s*$)/.test(rawLine);
    if (startsCode || codeDepth > 0) {
      codeDepth = Math.max(0, codeDepth + (rawLine.match(/\{/g) ?? []).length - (rawLine.match(/\}/g) ?? []).length);
      continue;
    }
    let mask = rawLine.replace(/\\\s*$/, match => ' '.repeat(match.length));
    mask = mask.replace(/"[^"\n]*"|`[^`\n]*`/g, blank);
    mask = mask.replace(/(^|[\s(])'[^'\n]+'(?=$|[\s).,!?:;])/g, match => blank(match));
    for (const clause of mask.matchAll(/[^.!?;]+[.!?;]?/g)) {
      const span = trimSpan(source, lineStart + clause.index, lineStart + clause.index + clause[0].length);
      const text = mask.slice(span.start - lineStart, span.end - lineStart);
      if (text.trim()) out.push({ ...span, mask: text, section, origin });
    }
  }
  return out;
}

export function segmentsFor(input = {}) {
  const segments = proseSegments(input.prompt, 'prompt');
  const contexts = Array.isArray(input.context) ? input.context : [input.context];
  for (const context of contexts) if (typeof context === 'string') segments.push(...proseSegments(context, 'context', 'Additional context'));
  if (input.goal) segments.push(...proseSegments(input.goal, 'goal', 'Desired outcome'));
  for (const answer of input.answers ?? []) if (answer && answer.selected !== false && typeof answer.answer === 'string') {
    const purpose = ['task', 'goal', 'purpose', 'prompt-purpose'].includes(answer.questionId);
    segments.push(...proseSegments(answer.answer, 'answer', purpose || ['task', 'goal'].includes(answer.answerRole) ? 'Desired outcome' : 'Clarification answer')
      .map(segment => ({ ...segment, questionId: answer.questionId, answerRole: answer.answerRole ?? (purpose ? 'goal' : 'clarification') })));
  }
  for (const suggestion of input.suggestions ?? []) if (suggestion && suggestion.selected !== false && typeof suggestion.text === 'string') {
    segments.push(...proseSegments(suggestion.text, 'suggestion', 'Selected instructions'));
  }
  return segments;
}

export function evidence(segment, match) {
  return { text: segment.text, section: segment.section, start: segment.start, end: segment.end, origin: segment.origin,
    ...(segment.questionId ? { questionId: segment.questionId, answerRole: segment.answerRole } : {}),
    matchText: match?.[0] ?? segment.text, matchStart: segment.start + (match?.index ?? 0) };
}
const uniqueEvidence = values => values.filter((entry, index, all) => all.findIndex(other => other.origin === entry.origin && other.section === entry.section && other.text === entry.text) === index);
export function collect(segments, pattern, affirmative = false, keepMultiple = false) {
  const found = [];
  for (const segment of segments) {
    const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    for (const match of segment.mask.matchAll(regex)) {
      const prefix = segment.mask.slice(0, match.index).split(/\b(?:but|however|instead)\b/i).at(-1);
      if (affirmative && /(?:\bdo\s+not|\bdon['’]t|\bnot|\bnever|\bavoid|\bwithout)\s+(?:\w+\s+){0,3}$/i.test(prefix)) continue;
      found.push(evidence(segment, match));
    }
  }
  return keepMultiple ? found : uniqueEvidence(found);
}

// Check each request verb separately so an early "give hints ... my own
// solution" cannot swallow a later, real request in the same clause. Rationale
// and future permission are not the object of the earlier request verb.
function collectSolutionRequests(segments) {
  const requests = [];
  const verb = /\b(?:suggest|propose|provide|give|show|supply|return|write|explain|fix|repair|want|need)\b/gi;
  const directive = /^(?:(?:suggest|propose|provide|give|show|supply|return|write|explain)\b(?<link>[^.!?;\n]{0,65}?)\b(?:fix|fixes|patch|solution|corrected\s+code|answers?|changes?)\b|(?:fix|repair)\s+(?:this|the|my)\s+(?:code|function|program|bug)\b|(?:want|need)\s+(?:a|the)?\s*(?:complete|full|worked)\s+(?:answer|solution)\b)/i;
  for (const segment of segments) for (const start of segment.mask.matchAll(verb)) {
    const match = segment.mask.slice(start.index).match(directive);
    if (!match) continue;
    const prefix = segment.mask.slice(0, start.index).split(/\b(?:but|however|instead)\b/i).at(-1);
    const directNegation = /(?:\bdo\s+not|\bdon['’]t|\bnot|\bnever|\bavoid|\bwithout)\s+(?:\w+\s+){0,3}$/i.test(prefix);
    const coordinatedNegation = /\b(?:do\s+not|don['’]t|never|avoid|without)\b[^.!?;\n]{0,100}\b(?:or|nor|and)\s*$/i.test(prefix);
    const futurePermission = /\b(?:unless|until|after|(?:only\s+)?if)\s+(?:I|we)\s+(?:explicitly\s+)?(?:ask|request|approve|confirm|change|choose|allow)\b[^.!?;\n]*$/i.test(prefix);
    const link = match.groups?.link ?? '';
    const rationale = /\b(?:because|so\s+(?:that|I|we)|in\s+order\s+to|to\s+(?:help|let|allow|enable)\s+(?:me|us)|unless|until)\b/i.test(link);
    const laterRequestVerb = /\b(?:suggest|propose|provide|give|show|supply|return|write|explain)\b/i.test(link);
    const negatedObject = /\b(?:do\s+not|don['’]t|not|without|no|avoid|never)\b[^.!?;\n]{0,45}\b(?:fix|solution|answer|change|corrected)/i.test(match[0]);
    if (directNegation || coordinatedNegation || futurePermission || rationale || laterRequestVerb || negatedObject) continue;
    requests.push(evidence(segment, { 0: match[0], index: start.index }));
  }
  return uniqueEvidence(requests);
}

/** Shared with composition: only explicit learning/assistance constraints affect help mode. */
export function inspectHelpIntent(input = {}) {
  const segments = segmentsFor(input);
  const learningEvidence = collect(segments, /\b(?:my|our)\s+own\s+(?:solutions?|answers?|work|reasoning)|\b(?:learn|learning|understand)\s+(?:it|this|the\s+(?:method|process|concept))\s+(?:myself|ourselves)|\b(?:help|guide)\s+me\s+(?:learn|work\s+(?:it|this)\s+out)|\b(?:solve|work\s+(?:it|this)\s+out|figure\s+(?:it|this)\s+out)\s+(?:myself|on\s+my\s+own)\b/gi, true);
  const hintEvidence = collect(segments, /\b(?:hints?\s+only|only\s+(?:give|provide|offer)\s+(?:me\s+)?hints?|(?:guide|coach)\s+me\s+without\s+(?:giving|providing)\s+(?:me\s+)?(?:the\s+)?(?:answer|solution)|(?:give|offer|provide)\s+(?:me\s+)?(?:one|a|small|progressive)\s+hint)\b/gi, true);
  const restrictionEvidence = collect(segments, /\b(?:no|without)\s+(?:(?:a|the|any)\s+)?(?:fix(?:es)?|solutions?|answers?|corrected\s+code)\b|\b(?:do\s+not|don['’]t|not|never|avoid)\s+(?:(?:explain|show|give|provide|propose|suggest|supply|write|reveal)(?:ing)?\s+)?(?:(?:me|how|to|a|the|any|complete|full|working)\s+){0,5}(?:fix(?:es|ing)?|solutions?|answers?|corrected\s+code)\b|\b(?:find|identify|locate|focus\s+on\s+finding)\b[^.!?;\n]{0,60}\b(?:bug|problem|defect)\s+only\b/gi);
  const solutionEvidence = collectSolutionRequests(segments);
  const hints = hintEvidence.length > 0;
  const bounded = hints || restrictionEvidence.length > 0;
  const helpMode = hints ? 'hints_only' : restrictionEvidence.length ? 'diagnosis_only' : solutionEvidence.length ? 'full_solution' : 'unspecified';
  return {
    detected: learningEvidence.length > 0,
    helpMode,
    learningEvidence,
    restrictionEvidence: uniqueEvidence([...restrictionEvidence, ...hintEvidence]),
    solutionEvidence,
    conflicting: bounded && solutionEvidence.length > 0,
  };
}

function criterionRefs(snapshot, ids) {
  const criteria = Array.isArray(snapshot?.criteria) ? snapshot.criteria : [];
  return ids.flatMap(id => {
    const c = criteria.find(item => item.id === id);
    return c ? [{ id: c.id, sourceId: c.sourceId, label: c.label, canonicalKeys: c.canonicalKeys ?? [],
      locator: c.locator, targetLevel: c.targetLevel, evidenceStatus: c.evidenceStatus,
      use: 'Adapted design lens for the Librarian response; not an official prompt/model rating.' }] : [];
  });
}

export function analyzePrompt(input = {}, snapshot = {}) {
  const intent = inspectHelpIntent(input);
  const segments = segmentsFor(input);
  const findings = [];
  const checks = [];
  const add = (id, title, status, priority, examples, explanation, action, refs, extra = {}) => findings.push({
    id, title, status, priority, evidence: uniqueEvidence(examples), explanation, action,
    criterionRefs: criterionRefs(snapshot, refs), basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review', ...extra,
  });
  const refinement = evaluateRefinement({ input, segments, collect, evidence });
  const risks = evaluateRiskChecks({ input, segments, collect, evidence });
  for (const rule of [...refinement.findings, ...risks.findings]) {
    const { refs, ...finding } = rule;
    findings.push({ ...finding, criterionRefs: criterionRefs(snapshot, refs ?? []), basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review' });
  }
  checks.push(...refinement.checks, ...risks.checks);
  checks.push({ id: 'instruction-conflict', status: intent.conflicting ? 'needs_attention' : 'no_conflict_found', method: 'Explicit help-boundary and affirmative solution-directive matching in prose.' });
  if (intent.conflicting) add('help-boundary-conflict', 'The prompt asks for both limited help and a fix', 'needs_attention', 1,
    [...intent.restrictionEvidence, ...intent.solutionEvidence],
    'One part limits assistance to hints or finding the problem, while another asks for a change, fix or answer. A recipient could follow the broader instruction and disclose more than you intended.',
    'Choose the level of help you want, then preview a revision that removes the competing instruction. Keep diagnosis-only or hints if you want to develop the solution yourself.',
    ['HV-02', 'HV-05', 'HX-09', 'NN-05'], { remedyId: 'resolve-help-level' });

  if (intent.detected) add('learning-ownership', 'Keep the requested learning boundary visible', 'review', 2,
    [...intent.learningEvidence, ...intent.restrictionEvidence],
    'You explicitly want to do your own reasoning or produce your own answer. That is a response constraint; mentioning schoolwork alone would not establish it. The Librarian should tailor suggestions without solving the supplied task.',
    intent.helpMode === 'diagnosis_only' ? 'Ask for the likely problem or a diagnostic question, without replacement code, a patch, or instructions for fixing it.' : intent.helpMode === 'full_solution' ? 'You also request a full solution. Keep that request if deliberate, or explicitly choose diagnosis-only or hints if you want less assistance. Do not silently combine the two levels.' : 'If you want to develop the solution yourself, ask for one small hint or diagnostic question at a time and a pause for your attempt. Confirm that this matches your intended level of help.',
    ['HV-04', 'HV-09', 'HX-04', 'NIST-G07'], { remedyId: 'preserve-learning-boundary' });

  const rewriteRestrictions = collect(segments, /\b(?:do\s+not|don['’]t|never|without|avoid)\s+(?:rewrit(?:e|ing)|chang(?:e|ing))\b[^.!?;\n]{0,40}/gi);
  const rewriteRequests = collect(segments, /\b(?:rewrite|refactor|replace)\s+(?:(?:this|the|my|existing)\s+)?(?:code|function|text|paragraph|draft|essay)\b/gi, true)
    .filter(item => !rewriteRestrictions.some(restriction => restriction.text === item.text && restriction.origin === item.origin));
  checks.push({ id: 'rewrite-conflict', status: rewriteRestrictions.length && rewriteRequests.length ? 'needs_attention' : 'no_conflict_found' });
  if (rewriteRestrictions.length && rewriteRequests.length) add('rewrite-scope-conflict', 'The requested editing scope conflicts', 'needs_attention', 1,
    [...rewriteRestrictions, ...rewriteRequests],
    'The request both protects the existing wording/code and asks for a replacement. Those directions can produce different outputs.',
    'Choose explanation/review only, or explicitly authorize rewriting. Remove the competing direction before using the revised prompt.',
    ['HV-02', 'HX-09', 'NN-05']);

  const lengths = collect(segments, /\b(?:exactly|at\s+least|under|at\s+most|no\s+more\s+than|maximum(?:\s+of)?|minimum(?:\s+of)?)\s+\d+\s+words?\b/gi, false, true);
  let min = null, max = null;
  for (const item of lengths) {
    const value = Number(item.matchText.match(/\d+/)?.[0]);
    if (/^(?:exactly|at least|minimum)/i.test(item.matchText)) min = min === null ? value : Math.max(min, value);
    if (/^(?:exactly|under|at most|no more than|maximum)/i.test(item.matchText)) {
      const bound = /^under/i.test(item.matchText) ? value - 1 : value;
      max = max === null ? bound : Math.min(max, bound);
    }
  }
  checks.push({ id: 'length-conflict', status: min !== null && max !== null && min > max ? 'needs_attention' : 'no_conflict_found' });
  if (min !== null && max !== null && min > max) add('length-conflict', 'The word limits cannot both be met', 'needs_attention', 2, lengths,
    `The stated minimum (${min} words) exceeds the stated maximum (${max} words).`,
    'Keep one range or remove one limit, then review the updated draft.', ['HV-05', 'NN-05']);

  const leading = collect(segments, /\b(?:obviously|undeniably|clearly)\s+(?:the\s+)?(?:best|right|wrong|superior|inferior)\b|\b(?:prove|show|explain)\s+(?:why|that)\b[^.!?;\n]{0,60}\b(?:best|always|never)\b/gi, true);
  checks.push({ id: 'leading-premise', status: leading.length ? 'review' : 'no_cue_found' });
  if (leading.length) add('leading-premise', 'Check whether the settled conclusion is intentional', 'review', 3, leading,
    'The wording may ask the recipient to confirm a conclusion rather than compare the available support. A persuasive task can still be intentional.',
    'Keep the stance if it is deliberate, or ask for assumptions, counterevidence and conditions that would change the conclusion.',
    ['HV-02', 'HX-10', 'NIST-G08']);

  if (intent.detected || ['hints_only', 'diagnosis_only'].includes(intent.helpMode)) add('learning-evidence-gap', 'The benchmark does not measure this kind of help', 'review', 4,
    [...intent.learningEvidence, ...intent.restrictionEvidence],
    'The supplied coding benchmark measures task performance, not whether a model respects hints-only boundaries, supports learning, or avoids giving away a fix. No current product assessment of those behaviors is supplied.',
    'Treat any coding shortlist as a broad performance proxy. Evaluate whether the actual response respects the chosen help boundary; do not interpret the fit band as a tutoring-quality score.',
    ['HV-08', 'HX-02', 'NIST-C05'], { measurementStatus: 'not_assessed', evidenceStatus: 'Not enough evidence' });

  const context = buildDepthContext({ input, segments, collect, evidence, analysis: { findings, checks, readiness: { status: refinement.requiredClarifications.length ? 'clarify' : 'review' } } });
  const deeper = [evaluateTechnicalDepth({ input, segments, collect, evidence, context }), evaluateEverydayDepth({ input, segments, collect, evidence, context })];
  const labels = { debugging: 'Debugging', coding: 'Writing or changing code', data_analysis: 'Data analysis', design: 'Interface design', automation: 'Automation', writing: 'Writing and editing', research: 'Research', summarization: 'Summarizing', comparison: 'Comparing options', brainstorming: 'Brainstorming', planning: 'Planning', translation: 'Translation', learning: 'Learning' };
  const depthChecks = deeper.flatMap(result => result.checks);
  const replaceable = new Set(['subject-clarity', 'outcome-clarity', 'audience-context', 'output-format', 'success-criteria', 'scope-bounds', 'domain-context', 'evidence-grounding']);
  for (const rule of deeper.flatMap(result => result.findings)) {
    const { refs, ...finding } = rule;
    const replaced = findings.filter(item => replaceable.has(item.id) && (rule.refines ?? []).includes(item.id) && !item.clarification?.requiredForReadiness);
    const refsById = new Map([...criterionRefs(snapshot, refs ?? []), ...replaced.flatMap(item => item.criterionRefs)].map(ref => [ref.id, ref]));
    for (const old of replaced) findings.splice(findings.indexOf(old), 1);
    findings.push({ ...finding, criterionRefs: [...refsById.values()], replacesFindingIds: replaced.map(item => item.id), basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review' });
  }
  checks.push(...depthChecks);
  const profileIds = [...new Set(deeper.flatMap(result => result.profiles).map(profile => typeof profile === 'string' ? profile : profile.id))];
  const taskDepth = { version: 'task-depth-1.0', profiles: profileIds.map(id => ({ id, label: labels[id] ?? id, ruleIds: depthChecks.filter(check => check.profile === id).map(check => check.id) })), consideredChecks: depthChecks.length, appliedChecks: depthChecks.filter(check => check.status !== 'not_assessed').length };

  findings.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  findings.splice(0, findings.length, ...redactSensitiveFindingEvidence(findings, input));
  const urgent = findings.filter(f => f.status === 'needs_attention').length;
  const requiredClarifications = findings.filter(f => f.clarification?.requiredForReadiness).map(f => ({ id: f.clarification.id, title: f.title, question: f.clarification.prompt }));
  const readiness = {
    status: requiredClarifications.length ? 'clarify' : findings.length ? 'review' : 'ready_with_limits',
    label: requiredClarifications.length ? 'Clarify the intended task first' : findings.length ? 'Review these refinements' : 'No local cue found',
    summary: requiredClarifications.length ? 'Name what you want the recipient to do and what it should concern. The wizard can organize your answer, but it cannot choose your intent for you.'
      : urgent ? 'Check the missing information and conflicting directions below. Optional questions help you refine the draft; they do not supply facts for you.'
        : findings.length ? 'The intended task is recognizable. Review the specific refinements below and keep the ones that fit your purpose.' : 'The available checks found no related wording cue. This is not proof that the prompt is complete, accurate or safe.',
    requiredClarifications,
    optionalRefinements: findings.filter(f => f.clarification && !f.clarification.requiredForReadiness).map(f => ({ id: f.clarification.id, title: f.title })),
  };
  const coverage = evaluateCriteriaCoverage(snapshot, { findings, checks });
  return {
    method: 'local_rule_analysis', version: ANALYSIS_VERSION,
    summary: readiness.summary,
    findings,
    readiness, coverage, coverageSummary: summarizeCriteriaCoverage(coverage), taskDepth,
    learningIntent: intent,
    checks,
    input: { prompt: String(input.prompt ?? ''), context: input.context ?? '', goal: String(input.goal ?? ''), answers: input.answers ?? [], suggestions: input.suggestions ?? [] },
    limits: [
      'These are rule-based findings about supplied prompt instructions, not measurements of model performance or completed product evaluations.',
      'Framework links are adapted design lenses. Overlapping Horvitz/HAX/Nielsen concepts are not independent experiments and supply no numeric prompt grade.',
      'A suggested wording change has an untested proposed effect. No claim of improved learning, safety or output quality is made.',
      'Local rules can miss conflicts and can misread complex prose. Code and quoted examples are excluded from instruction matching; review the exact excerpts.',
      'Coverage records explain every supplied criterion: local text checks, wizard controls or other evidence needed. No-cue results and implemented controls are not criterion passes.',
    ],
  };
}
