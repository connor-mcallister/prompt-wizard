/**
 * Local, deterministic review. No I/O, telemetry, browser access or network calls.
 * The UI invokes review() only after a deliberate manual action.
 * All records returned here belong to the caller's in-memory review session.
 */
import { analyzePrompt, inspectHelpIntent } from './analyze.js';
import { suggestExtraRefinements } from './addons.js';

export const ENGINE_VERSION = 'local-rules-2.0';

export const TASKS = Object.freeze([
  { id: 'prompt_drafting', label: 'Draft or refine a prompt', metric: null },
  { id: 'debugging', label: 'Find or fix a code defect', metric: 'coding' },
  { id: 'coding', label: 'Write or change code', metric: 'coding' },
  { id: 'explain_code', label: 'Explain code without rewriting it', metric: null },
  { id: 'writing', label: 'Write or revise prose', metric: null },
  { id: 'summarization', label: 'Summarize supplied material', metric: null },
  { id: 'reasoning', label: 'Solve a reasoning or math problem', metric: 'reasoning' },
  { id: 'data_analysis', label: 'Analyze data', metric: 'data_analysis' },
  { id: 'research', label: 'Research a question', metric: 'research' },
  { id: 'design', label: 'Design a website or interface', metric: 'design' },
  { id: 'browser', label: 'Complete a task in a browser', metric: 'browser' },
  { id: 'agentic', label: 'Carry out a multi-step agent task', metric: 'long_agentic' },
  { id: 'general', label: 'Other or uncertain task', metric: null },
]);

export const DEFAULT_PREFERENCES = Object.freeze({
  excludedFamilies: [], offerFormat: true, offerContext: true,
  offerAssumptions: true, priority: 'performance', requireVerifiedFree: false,
});

export const LABEL_POLICY = Object.freeze({
  id: 'livebench-absolute-bands', version: '1.0', status: 'provisional_unvalidated',
  inputMetric: 'A single mapped LiveBench category on its native 0–100 scale',
  evidenceRequirements: 'One published, exact-model/configuration category result from the fixed 2026-10-25 snapshot.',
  bands: [
    { minimum: 85, label: 'Very strong fit' },
    { minimum: 70, label: 'Strong fit' },
    { minimum: 50, label: 'Moderate fit' },
    { minimum: 0, label: 'Limited fit' },
  ],
  limitation: 'Prototype bands are uncalibrated project choices. They describe a benchmark proxy, not likelihood of success or a validated measure of personal task fit.',
});

const clone = value => JSON.parse(JSON.stringify(value));
const stableValue = value => Array.isArray(value) ? value.map(stableValue)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])])) : value ?? null;
const canonical = value => JSON.stringify(stableValue(value));

/** Whitelists preference fields; prompt text and remote authorization cannot be saved here. */
export function sanitizePreferences(value = {}) {
  return {
    excludedFamilies: Array.isArray(value.excludedFamilies)
      ? [...new Set(value.excludedFamilies.filter(x => typeof x === 'string'))] : [],
    offerFormat: typeof value.offerFormat === 'boolean' ? value.offerFormat : true,
    offerContext: typeof value.offerContext === 'boolean' ? value.offerContext : true,
    offerAssumptions: typeof value.offerAssumptions === 'boolean' ? value.offerAssumptions : true,
    priority: ['performance', 'cost', 'speed'].includes(value.priority) ? value.priority : 'performance',
    requireVerifiedFree: value.requireVerifiedFree === true,
  };
}

export function interpretTask(prompt) {
  const text = String(prompt || '');
  // The local composer adds this exact leading section heading. Remove only
  // that wrapper for the anchored deliverable rule; preserve the full source
  // for other task cues and the review's recorded input.
  const requestText = text.replace(/^Task:\r?\n/, '');
  const helpIntent = inspectHelpIntent({ prompt: text });
  const boundedInvestigation = (['diagnosis_only', 'hints_only'].includes(helpIntent.helpMode) || /^Help boundary:\r?$/m.test(text))
    && /^\s*(?:Help me (?:locate the likely problem in|investigate)|Find the bug in)\s+(?:this|the|following|my)\s+(?:function|code|script|program|method|component)\b/i.test(requestText);
  const rules = [
    // Match the requested deliverable near the start of the request. Coding or
    // debugging mentioned as the future prompt's topic is not the current task.
    // Exclude direct code artifacts such as a prompt parser or command-prompt app.
    ['prompt_drafting', /^\s*(?:(?:okay|ok|well|so)[,!:.]?\s+)*(?:please\s+)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:help\s+me\s+)?(?:write|draft|generate|compose|create|rewrite|revise|refine|improve|edit|give\s+me|provide(?:\s+me(?:\s+with)?)?)\s+(?:(?!(?:function|program|script|command|shell|terminal|using|with|from|based|following|according|that|which|for|to|called|named)\b)[a-z][a-z-]*\s+){0,6}prompts?\b(?!\s+(?:parser|validator|builder|editor|input|field|dialog|box|window|handler|function|component|app|extension|plugin|library|manager|tool|wizard)\b)/i],
    ['explain_code', /\b(explain|understand|walk\s+me\s+through)\b[\s\S]*\b(function|code|algorithm|class|method|script)\b|\b(function|code)\b[\s\S]*\b(structured|works)\b|\bwhat\s+does\b[\s\S]*\b(function|code|script)\b[\s\S]*\bdo\b/i],
    ['debugging', /\b(debug|debugging|bug|exception|stack\s*trace|failing\s+test)\b|\b(fix|error)\b[\s\S]*\b(code|function|program|script|test|api|syntax|runtime)\b/i],
    ['data_analysis', /\b(analy[sz]e|analysis|visuali[sz]e|chart|regression|trend|clean)\b[\s\S]*\b(data|dataset|spreadsheet|csv|survey|table|statistics)\b|\b(dataset|spreadsheet|csv)\b/i],
    ['design', /\b(design|mockup|prototype|layout)\b[\s\S]*\b(website|web\s*page|interface|dashboard|ui|landing\s*page)\b/i],
    ['browser', /\b(browser|web\s*page)\b[\s\S]*\b(click|navigate|fill|book|form|automate)\b|\b(automate|navigate)\b[\s\S]*\b(browser|website)\b/i],
    ['coding', /\b(write|implement|build|refactor|create|change|generate)\b[\s\S]*\b(code|function|script|class|program|api|extension|software|app)\b/i],
    ['summarization', /\b(summar(?:y|ies|ize|ise)|abstract|shorten|condense)\b/i],
    ['writing', /\b(write|rewrite|draft|edit|revise|proofread|writing|voice|essay|prose|reflection|email|poem|story)\b/i],
    ['research', /\b(research|investigate|literature|sources|citations|evidence|find\s+studies|fact.?check)\b/i],
    ['reasoning', /\b(solve|prove|proof|equation|math|mathematics|logic\s+puzzle|reasoning|calculate)\b/i],
    ['agentic', /\b(agent|multi.?step|end.to.end)\b[\s\S]*\b(task|workflow|plan|execute|carry\s+out)\b/i],
  ];
  let matches = rules.flatMap(([id, pattern]) => {
    const match = (id === 'prompt_drafting' ? requestText : text).match(pattern);
    return match ? [{ id, cue: match[0].slice(0, 180) }] : [];
  });
  if (boundedInvestigation) {
    // Recognized local-composer investigation openings express the main task.
    // A later "do not ... explain" boundary must not turn that task into code
    // explanation merely because source code appears further down the prompt.
    matches = [{ id: 'debugging', cue: requestText.split(/\r?\n/)[0].slice(0, 180) }, ...matches.filter(c => !['debugging', 'explain_code'].includes(c.id))];
  }
  const task = TASKS.find(t => t.id === matches[0]?.id) || TASKS.at(-1);
  return {
    taskId: task.id, label: task.label, summary: task.label,
    method: 'local_rule_match', cues: matches, metric: task.metric, corrected: false,
    mappingStatus: task.metric ? 'proposed_proxy' : 'no_supported_mapping',
    limitation: task.metric
      ? `The LiveBench ${task.metric} category is a proposed proxy for this task; this mapping has not been evaluated.`
      : 'The bundled measured categories do not establish fit for this task. Prompt help remains available.',
  };
}

export function fitLabel(score, hasEvidence = true) {
  if (!hasEvidence || !Number.isFinite(score) || score < 0 || score > 100) return null;
  return LABEL_POLICY.bands.find(band => score >= band.minimum).label;
}

export function promptHelp(prompt, interpretation, preferences, analysis) {
  const suggestions = [];
  const questions = [];
  const add = (id, purpose, text, reason, extra = {}) => suggestions.push({
    id, purpose, text, reason, operation: 'append', basis: 'general_local_rule',
    evidenceStatus: 'proposed_guidance', testStatus: 'not_tested',
    limitation: 'Suggested effect only; no improvement has been established by testing.',
    ...extra,
  });
  for (const finding of analysis.findings ?? []) {
    const clarification = finding.clarification;
    if (clarification?.id && clarification.prompt && !questions.some(q => q.id === clarification.id)) questions.push({
      ...clarification, optional: true, findingId: finding.id,
      requiredForReadiness: clarification.requiredForReadiness ?? false,
    });
  }
  const hasAnswer = (...ids) => (analysis.input?.answers ?? []).some(answer => ids.includes(answer.questionId) && answer.selected !== false && String(answer.answer ?? '').trim());
  const hasQuestion = (...roles) => questions.some(question => roles.includes(question.answerRole) || roles.includes(question.id));
  const taskNeedsClarification = analysis.readiness?.status === 'clarify';
  const limitedHelp = ['hints_only', 'diagnosis_only'].includes(analysis.learningIntent.helpMode);
  if (analysis.learningIntent.conflicting) questions.push({ id: 'help-boundary',
    prompt: 'Should the recipient identify the problem only, give hints while you work, or provide a full solution? Choose the help level before using a revision.',
    options: ['Identify the problem only', 'Hints while I work', 'Full solution'], optional: true });
  if (!analysis.readiness && interpretation.taskId === 'general' && !hasQuestion('task', 'goal') && !hasAnswer('task', 'goal', 'purpose') && !analysis.input?.goal?.trim()) {
    questions.push({ id: 'task', prompt: 'What result do you want, and what will you use it for?', answerRole: 'task', optional: true });
  }
  if (interpretation.taskId === 'prompt_drafting' && preferences.offerContext && !hasPromptPurpose(prompt) && !hasQuestion('goal', 'prompt-purpose') && !hasAnswer('prompt-purpose', 'goal', 'purpose') && !analysis.input?.goal?.trim()) {
    questions.push({ id: 'prompt-purpose', prompt: 'What should the new prompt help its recipient do? Name the intended task or outcome; a tool or project name alone does not specify it.', answerRole: 'goal', optional: true });
  }
  if (interpretation.cues.some(c => c.id === 'debugging') && interpretation.cues.some(c => c.id === 'explain_code') && !/\b(do\s+not|don.t|without)\b[\s\S]*\b(rewrite|change|fix|rewritten)\b/i.test(prompt)) {
    questions.push({ id: 'code-intent', prompt: 'Should the review focus on explaining the code or changing it to fix a defect? Correct the task above, or continue with the current interpretation.', optional: true });
  }
  if (/\b(obviously|clearly|undeniably)\b[\s\S]*\b(best|right|wrong|superior|inferior)\b|\b(prove|show|explain)\b[\s\S]*\b(why|that)\b[\s\S]*\b(best|always|never)\b/i.test(prompt)) {
    questions.push({ id: 'intent', prompt: 'Do you want a persuasive argument for your position, or an open comparison?', options: ['Persuasive argument', 'Open comparison', 'Keep my wording'], optional: true });
    if (preferences.offerAssumptions) add('assumptions', 'Examine the premise',
      'Separate the information I provided from assumptions. Identify relevant counterevidence and explain where the conclusion remains uncertain.',
      'The wording may frame a conclusion as already settled. If that is intentional, keep the original or adapt this block.');
  }
  if (!taskNeedsClarification && !limitedHelp && preferences.offerFormat && !/\b(bullet|table|json|csv|paragraph|outline|step.by.step|words?|sentences?|format|smallest\s+change)\b/i.test(prompt)) {
    add('format', 'Specify the format', 'Start with a concise answer, then give the supporting steps and any important limitations.', 'No clear output format was found by the local rule. Edit this block to suit your purpose.');
  }
  const refersToMissingMaterial = /\b(this|following|attached|below)\b[\s\S]*\b(function|code|text|document|dataset|data|reflection|passage)\b|\b(this|following|attached)\s+(function|code|text|document|dataset|reflection|passage)\b/i.test(prompt)
    && !/```|\n.{8,}|\{[\s\S]*\}|\bfunction\s+\w+\s*\(/i.test(prompt);
  if (!taskNeedsClarification && preferences.offerContext && (prompt.trim().length < 100 || refersToMissingMaterial)) {
    if (!analysis.readiness && !hasQuestion('context', 'material', 'prompt-purpose') && !hasAnswer('context', 'material') && !(Array.isArray(analysis.input?.context) ? analysis.input.context.some(value => String(value).trim()) : String(analysis.input?.context ?? '').trim())) questions.push({ id: 'context', prompt: refersToMissingMaterial ? 'Is the material to review included? Paste only the context you want considered.' : 'Are there constraints or context the tool needs? You can skip this.', answerRole: 'context', optional: true });
    add('context', 'Add missing context', 'If essential information is missing, ask me for it before making assumptions. Work only from the material I provide.', 'A short prompt or a reference to material may leave context unclear. This block does not supply that material.');
  }
  if (limitedHelp) {
    const diagnosisOnly = analysis.learningIntent.helpMode === 'diagnosis_only';
    const debugging = interpretation.taskId === 'debugging';
    const related = analysis.findings.filter(f => ['learning-ownership', 'help-boundary-conflict', 'learning-evidence-gap'].includes(f.id));
    const boundaryFinding = related[0];
    add('learning-boundary', diagnosisOnly ? debugging ? 'Keep help to diagnosis only' : 'Keep help to feedback only' : 'Keep help to hints only',
      diagnosisOnly
        ? debugging ? 'Focus on identifying the likely problem only. Do not explain how to fix it, propose a change, or provide corrected code. Leave the solution for me to develop.' : 'Give feedback on what I should examine or improve, without completing the task or supplying the finished answer. Leave the work for me to develop.'
        : debugging ? 'Give one small hint or diagnostic question at a time, then pause for my attempt. Do not reveal the fix, replacement code, or a worked solution unless I explicitly ask to change the help level.' : 'Give one small hint or guiding question at a time, then pause for my attempt. Do not complete the task or reveal the finished answer unless I explicitly ask to change the help level.',
      'This follows your explicit assistance boundary. Adding an instruction to complete the task would conflict with it.',
      { findingIds: related.map(f => f.id), criterionRefs: boundaryFinding?.criterionRefs ?? [], basis: 'constraint_aware_local_rule' });
    if (preferences.offerFormat) add('learning-output', 'Make the response boundary concrete',
      diagnosisOnly
        ? debugging ? 'Keep the response to a brief diagnosis and the evidence for it. Stop before giving repair steps, replacement expressions, or an implementation.' : 'Keep the response to brief feedback with reasons. Stop before writing the finished response or doing the work for me.'
        : 'Start with a guiding question rather than an answer. After I respond, check my reasoning and offer one further hint only if needed.',
      'A concrete response pattern makes the selected help level easier to inspect. Its educational benefit has not been tested.',
      { findingIds: related.map(f => f.id), criterionRefs: boundaryFinding?.criterionRefs ?? [], basis: 'constraint_aware_local_rule' });
  } else if (interpretation.taskId === 'debugging') add('debugging', 'Clarify the task',
    'Identify the likely cause, propose the smallest targeted change, and describe a check that would confirm the fix. Preserve unrelated behavior.',
    'General debugging guidance; not a tested tool-specific intervention.');
  if (interpretation.taskId === 'explain_code') add('explain', 'Preserve the intention',
    'Explain the existing code and its design choices. Do not rewrite it unless I ask. Distinguish observed behavior from assumptions about the author’s intent.',
    'General explanation guidance; no coding score is used as proof of explanation quality.');
  const extras = suggestExtraRefinements(analysis, preferences).filter(item => item.id !== 'extra-assumptions' || !suggestions.some(suggestion => suggestion.id === 'assumptions'));
  return { suggestions: [...extras, ...suggestions.filter(item => !extras.length || !['format', 'context'].includes(item.id))], questions };
}

function hasPromptPurpose(prompt) {
  // A conservative cue for an expressed downstream task. Merely sending,
  // pasting or submitting to a named tool does not establish that task.
  return /\b(?:debugging|summari[sz]ation|fact[- ]checking|translation)\s+prompts?\b/i.test(prompt)
    || /\b(?:to|for|that(?:\s+will)?|(?:want|need)\s+(?:it\s+)?to|(?:goal|task)\s+(?:is\s+)?to)\s+(?:help\s+(?:me|us)\s+)?(?:debug|fix|explain|write|draft|implement|build|review|test|summari[sz]e|compare|research|analy[sz]e|design|translate|plan|evaluate|revise|edit|solve|calculate|generate)\b/i.test(prompt)
    || /[:\n]\s*(?:debug|fix|explain|write|implement|build|review|test|summari[sz]e|compare|research|analy[sz]e|design|translate|plan|evaluate|revise|edit|solve|calculate)\b/i.test(prompt);
}

const genericLimitations = [
  'Static supplied reference snapshots; the group has not rerun the benchmarks or verified current consumer-product availability.',
  'Only one LiveBench category contributes numerical weight. Arena, Artificial Analysis, interaction criteria and responsible-AI references are not a combined nine-source score.',
  'Consumer access, subscription cost and speed are unknown. API price does not establish subscription cost.',
  'Exact benchmark variants and effort settings may be unavailable on a linked website. A website name does not establish the current exact model.',
  'A numerical lead has no uncertainty estimate here and is not evidence of a reliable advantage for this prompt.',
];

function currentIdentity(value, models) {
  const supplied = typeof value === 'string' ? value.trim() : String(value?.id || value?.name || '').trim();
  if (!supplied || /^(unknown|unsure|not known)$/i.test(supplied)) return { supplied: supplied || 'Unknown', identityStatus: 'unknown', matchedModelId: null };
  const matches = models.filter(model => (model.id === supplied || model.name?.toLowerCase() === supplied.toLowerCase())
    && (typeof value !== 'object' || value.configuration === undefined || canonical(value.configuration) === canonical(model.configuration)));
  return {
    supplied, identityStatus: 'user_supplied', matchedModelId: matches.length === 1 ? matches[0].id : null,
    limitation: matches.length === 1
      ? 'User-selected benchmark identity; the extension has not verified the website’s serving model or settings.'
      : 'No unique exact model/configuration match. Family and partial labels are not automatically joined.',
  };
}

/**
 * @param {object} input {prompt, taskOverride?, taskDescription?, preferences?, currentModel?, context?, preset?, inputRevision?}
 * @param {object} snapshot Bundled normalized reference.json; only published LiveBench records score.
 */
export function review(input = {}, snapshot = {}) {
  const prompt = String(input.prompt || '');
  if (!prompt.trim()) throw new Error('Add a draft prompt before reviewing.');
  const preferences = sanitizePreferences(input.preferences);
  let interpretation = interpretTask(prompt);
  if (input.taskOverride) {
    const task = TASKS.find(t => t.id === input.taskOverride);
    if (!task) throw new Error(`Unknown task correction: ${input.taskOverride}`);
    interpretation = { ...interpretation, detectedTaskId: interpretation.taskId, taskId: task.id,
      label: task.label, metric: task.metric, summary: String(input.taskDescription || task.label),
      corrected: true, method: 'user_correction', mappingStatus: task.metric ? 'proposed_proxy' : 'no_supported_mapping',
      limitation: task.metric ? `User-corrected task uses the proposed LiveBench ${task.metric} proxy; the mapping has not been evaluated.` : 'No supported measured mapping for this corrected task.',
    };
  } else if (input.taskDescription?.trim()) {
    interpretation = { ...interpretation, summary: input.taskDescription.trim(), descriptionEdited: true };
  }
  const analysisInput = input.analysisInput && typeof input.analysisInput === 'object' ? input.analysisInput : {
    context: typeof input.context === 'string' ? input.context : '', goal: input.goal, answers: input.answers, suggestions: input.suggestions,
  };
  const analysis = analyzePrompt({ ...analysisInput, prompt, interpretation }, snapshot);
  const { suggestions, questions } = promptHelp(prompt, interpretation, preferences, analysis);
  const models = Array.isArray(snapshot.models) ? snapshot.models : [];
  const performance = Array.isArray(snapshot.performance) ? snapshot.performance : [];
  const sources = Array.isArray(snapshot.sources) ? snapshot.sources : [];
  const metric = interpretation.metric;
  const filters = [];
  const calculations = [];
  const unranked = [];
  const missingEvidence = [];
  const excluded = new Set(preferences.excludedFamilies.map(x => x.toLowerCase()));
  const limitations = [...genericLimitations, interpretation.limitation, LABEL_POLICY.limitation];
  if (analysis.findings.some(f => f.id === 'learning-evidence-gap')) limitations.push('Coding benchmark fit is not a tutoring-quality or hints-compliance rating. The reference data has not assessed whether a candidate respects this learning boundary.');
  if (preferences.priority !== 'performance') limitations.push(`${preferences.priority === 'cost' ? 'Cost' : 'Speed'} preference is recorded but not scored: comparable verified values and a conversion are unavailable.`);
  if (preferences.requireVerifiedFree) limitations.push('Verified-free access is a strict filter. Candidates with unknown consumer access cannot satisfy it.');
  if (!metric) limitations.push('Not enough evidence: this task has no approved measured mapping in the prototype. No fit labels or numeric rankings were assigned.');
  if (snapshot.limitations) limitations.push(...snapshot.limitations.filter(x => typeof x === 'string'));

  for (const model of models) {
    const family = typeof model.family === 'object' ? model.family.label || model.family.id : String(model.family || model.id);
    const familyId = typeof model.family === 'object' ? model.family.id : model.familyId || family;
    const base = { modelId: model.id, name: model.name || model.id, family, familyId, developer: model.developer || 'Unknown', configuration: clone(model.configuration ?? null) };
    if (excluded.has(family.toLowerCase()) || excluded.has(String(familyId).toLowerCase()) || excluded.has(model.id.toLowerCase())) {
      filters.push({ modelId: model.id, included: false, rule: 'excluded_family', reason: 'Excluded by the active visible tool filter.' });
      continue;
    }
    if (preferences.requireVerifiedFree && model.availability !== 'verified_free') {
      filters.push({ modelId: model.id, included: false, rule: 'require_verified_free', reason: 'Verified free consumer access is not established.', actual: model.availability || 'unknown' });
      continue;
    }
    filters.push({ modelId: model.id, included: true, rule: 'user_constraints', reason: 'No active filter excludes this candidate; access/cost remain unknown.' });
    if (!metric) {
      unranked.push({ ...base, fitLabel: null, score: null, evidenceStatus: 'Not enough evidence', reason: interpretation.limitation });
      continue;
    }
    const allMatches = performance.filter(r => r.modelId === model.id && r.metric === metric && r.sourceId === 'livebench-2026-10-25' && String(r.snapshotDate).slice(0, 10) === '2026-10-25');
    const matches = allMatches.filter(r => r.evidenceStatus === 'published_result' && r.simulation !== true && r.illustrative !== true
      && Number.isFinite(r.value) && r.value >= 0 && r.value <= 100 && ['0-100', '0–100'].includes(r.unit)
      && canonical(r.configuration) === canonical(model.configuration));
    if (matches.length !== 1) {
      const reason = allMatches.length > 1 ? 'Duplicate or ambiguous exact-model category records; excluded from scoring.' : allMatches.length ? 'Value, evidence status or configuration does not meet the fixed profile.' : 'No matching exact-model category result in the fixed snapshot.';
      missingEvidence.push({ modelId: model.id, metric, status: 'not_assessed', reason, candidateRecordIds: allMatches.map(r => r.id) });
      unranked.push({ ...base, fitLabel: null, score: null, evidenceStatus: 'Not enough evidence', reason });
      continue;
    }
    const record = matches[0];
    const weightedTerm = record.value * 1;
    calculations.push({ ...base, metric, nativeValue: record.value, normalizedValue: record.value,
      normalization: 'identity on native 0–100 scale', weight: 1, weightedTerm,
      weightSum: 1, score: weightedTerm / 1, formula: `(${record.value} × 1) / 1 = ${record.value}`,
      evidenceIds: [record.id], evidenceRecords: [clone(record)], sourceId: record.sourceId,
      snapshotDate: record.snapshotDate, fitLabel: fitLabel(record.value), evidenceStatus: 'Published benchmark proxy',
      reason: `${metric.replaceAll('_', ' ')} benchmark proxy for the interpreted task; exact variant and settings retained.`,
    });
  }
  calculations.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  calculations.forEach((c, index) => { c.exactRank = index > 0 && c.score === calculations[index - 1].score ? calculations[index - 1].exactRank : index + 1; });
  const familyBest = [];
  for (const candidate of calculations) {
    const same = familyBest.find(c => c.familyId === candidate.familyId);
    if (!same) familyBest.push({ ...candidate, tiedVariants: [] });
    else if (same.score === candidate.score) same.tiedVariants.push(candidate.modelId);
  }
  familyBest.forEach((c, index) => { c.rank = index > 0 && c.score === familyBest[index - 1].score ? familyBest[index - 1].rank : index + 1; });
  const cutoffScore = familyBest[2]?.score;
  const ranking = familyBest.filter((c, index) => index < 3 || c.score === cutoffScore);
  const current = currentIdentity(input.currentModel, models);
  const currentResult = calculations.find(c => c.modelId === current.matchedModelId) || unranked.find(c => c.modelId === current.matchedModelId) || null;
  const currentFilter = filters.find(f => f.modelId === current.matchedModelId);
  if (!models.length) limitations.push('Reference model collection is empty; reload the bundled reference data.');
  const profile = {
    id: `livebench-single-category-${metric || 'unsupported'}`, version: '1.0',
    status: 'prototype_proposed_mapping', taskId: interpretation.taskId,
    sourceId: 'livebench-2026-10-25', snapshotDate: '2026-10-25',
    activeMetrics: metric ? [{ id: metric, weight: 1, normalization: 'identity', unit: '0–100' }] : [],
    formula: 'sum(weight × normalized_value) / sum(weight)',
    cohort: models.map(m => m.id), eligibleScoredCohort: calculations.map(c => c.modelId),
    missingDataRule: 'Never impute missing values. Every scored candidate requires the same fixed active metric and exact configuration.',
    tieHandling: 'Competition ranks for equal scores; preserve ties at the shortlist cutoff. Alphabetical display order does not break a tie.',
    familyGrouping: 'Rank exact variants first; show each family’s best exact variant for this single metric. Do not combine variants or metrics.',
  };
  const sourceIds = [...new Set(calculations.map(c => c.sourceId))];
  const relevantArena = (snapshot.arena || []).filter(r => r.modelId && calculations.some(c => c.modelId === r.modelId));
  const audit = {
    engineVersion: ENGINE_VERSION, snapshotId: snapshot.snapshotId || 'unknown',
    input: { prompt, additionalContext: typeof input.context === 'string' ? input.context : String(input.additionalContext || ''), inputRevision: input.inputRevision ?? null },
    task: clone(interpretation), analysis: clone(analysis), preferences: clone(preferences), preset: clone(input.preset || null),
    currentModel: clone(current), productContext: clone(input.context && typeof input.context === 'object' ? input.context : {}),
    profile, labelPolicy: clone(LABEL_POLICY), filters, calculations, missingEvidence,
    sources: clone(sources.filter(s => sourceIds.includes(s.id))),
    otherSourceRecords: clone(relevantArena),
    nonScoringEvidence: {
      arena: 'Separate publisher/snapshot/configurations; no numerical blend or automatic claim of source disagreement.',
      artificialAnalysis: 'No collected model values; weight 0.',
      interactionQuality: 'Framework criteria and proposed checks; no current-product ratings; weight 0.',
      responsibleAI: 'Frameworks, historical methods and 2025 developer disclosures; no current model safety scores; weight 0.',
      illustrative: 'Illustrative assessments do not enter this evidence-backed profile.',
    },
    suggestionBasis: suggestions.map(s => ({ id: s.id, basis: s.basis, testStatus: s.testStatus })),
    limitations: [...new Set(limitations)],
  };
  return {
    engineVersion: ENGINE_VERSION, mode: 'local', interpretation, analysis, questions, suggestions,
    ranking, unranked, allFamilyResults: familyBest,
    evidenceStatus: ranking.length ? 'Published benchmark proxy' : 'Not enough evidence',
    currentModel: { ...current, result: currentResult, filter: currentFilter || null, action: 'Keeping the current tool is a valid choice.' },
    audit, limitations: audit.limitations,
  };
}
