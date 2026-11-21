/** Operational prompt checks. Missing information is a question, never an invented fact. */
const ACTION = /^(?:write|draft|compose|create|build|implement|generate|design|plan|summari[sz]e|shorten|condense|translate|explain|describe|compare|contrast|analy[sz]e|review|evaluate|assess|critique|edit|revise|rewrite|proofread|debug|troubleshoot|diagnose|fix|repair|refactor|change|extend|develop|visuali[sz]e|chart|explore|clean|examine|mockup|prototype|sketch|automate|find|identify|locate|solve|calculate|list|name|recommend|choose|select|test|check|research|investigate|teach|learn|study|coach|tutor|show|tell|outline|organize|organise|classify|extract|convert|format|improve|optimi[sz]e|make|give|provide|return|answer|define|suggest|brainstorm|send|publish|submit|book|purchase|buy|delete|remove|run|execute|install|upload|download|rename|move|copy|email|schedule|help\s+(?:me|us)\s+(?:to\s+)?(?:write|draft|create|build|plan|summari[sz]e|explain|compare|analy[sz]e|review|edit|debug|find|solve|understand|learn|improve))\b/i;
const GENERIC = /^(?:(?:please|can|could|would|will|you|i|we|me|us|my|our|a|an|the|some|any|more|much|with|on|in|for|about|of|to|it|this|that|these|those|help|assistance|support|something|anything|stuff|things?|project|task|work|request|problem|issue|essay|report|plan|app|application|program|code|function|email|letter|story|poem|better|good|nice|great|awesome|professional|detailed|useful|correct|appropriate|effective|optimal|best)\s*)*[.!?]*$/i;
const SOURCE_TASK = /\b(?:summari[sz]e|shorten|condense|translate|proofread|rewrite|revise|debug|critique|extract|review|analy[sz]e|explain)\b/i;
const MATERIAL = /\b(?:(?:this|that|these|the\s+following|following|attached|below|above|my)\s+(?:code|function|script|paragraph|draft|essay|email|article|text|document|report|dataset|data|spreadsheet|csv|passage|image|file|results?|proposal|resume)|(?:text|code|data|document|article|material|file)\s+(?:below|above|attached))\b/i;
const GOALS = new Set(['task', 'goal', 'purpose', 'prompt-purpose']);
const NORMAL_SECTIONS = new Set(['draft', 'task', 'desired outcome']);
const sourceFields = input => [input.prompt, input.goal, ...(Array.isArray(input.context) ? input.context : [input.context]), ...(input.answers ?? []).filter(a => a?.selected !== false).map(a => a.answer)].filter(x => typeof x === 'string');
const rawSources = input => sourceFields(input).join('\n\n');
const trim = value => String(value ?? '').trim();
const meaningful = value => {
  const text = trim(value).replace(/[.!?]+$/, '');
  const uncertain = /^(?:(?:i|we)\s+(?:(?:am|are)\s+)?(?:not\s+sure|unsure)|(?:(?:i|we)\s+)?(?:do\s+not|don['’]t)\s+know|not\s+sure|unsure|no\s+idea)\b/i.test(text);
  const delegated = /(?:^|[,.;!?])\s*(?:please\s+)?(?:suggest|propose|choose|recommend|ask|help\s+me\s+(?:choose|decide))\b/i.test(text);
  return Boolean(text) && !GENERIC.test(text) && (!uncertain || delegated) && !/^(?:unknown|idk|whatever|anything|something|none|n\/?a|skip|help|maybe|okay|ok|yes|no)(?:\s+(?:yet|really|at\s+all))?$/i.test(text);
};
const answered = (input, ids) => (input.answers ?? []).some(a => a?.selected !== false && ids.includes(a.questionId) && meaningful(a.answer));

function unwrap(value) {
  return value.trim().replace(/^(?:(?:okay|ok|hey|hello|so|well)[,!:.]?\s+)*(?:please\s+)?/i, '')
    .replace(/^(?:(?:can|could|would|will)\s+you\s+(?:please\s+)?|(?:i|we)\s+(?:want|need|would\s+like)\s+(?:you\s+)?to\s+)/i, '')
    .replace(/^(?:(?:i|we)['’]d\s+like\s+|(?:i|we)\s+(?:want|need|would\s+like)\s+|can\s+i\s+(?:get|have)\s+)/i, '')
    .replace(/^(?:would\s+you\s+mind\s+|(?:i|we)\s+(?:am|are)\s+(?:trying|looking|hoping)\s+to\s+)/i, '')
    .replace(/^please\s+/i, '');
}

const ASSISTED_ACTIONS = Object.freeze({
  planning: 'plan', writing: 'write', drafting: 'draft', designing: 'design',
  testing: 'test', reviewing: 'review', comparing: 'compare', explaining: 'explain',
  debugging: 'debug', implementing: 'implement', generating: 'generate',
  brainstorming: 'brainstorm', revising: 'revise', editing: 'edit',
  analyzing: 'analyze', analysing: 'analyse', researching: 'research',
  organizing: 'organize', organising: 'organise', choosing: 'choose',
  understanding: 'understand', learning: 'learn',
  troubleshooting: 'troubleshoot', diagnosing: 'diagnose', refactoring: 'refactor',
  changing: 'change', extending: 'extend', developing: 'develop',
  visualizing: 'visualize', visualising: 'visualise', charting: 'chart',
  exploring: 'explore', cleaning: 'clean', examining: 'examine',
  prototyping: 'prototype', sketching: 'sketch', automating: 'automate',
  tutoring: 'tutor', studying: 'study', coaching: 'coach', teaching: 'teach',
});

function assistedRequest(value) {
  // Only normalize an explicit request for assistance. Never search background
  // prose for a task merely because it mentions planning, testing or ideas.
  const assisted = value.match(/^(?:(?:some|your)\s+)?(?:help|assist(?:ance)?|support)(?:\s+(?:me|us))?\s+(?:(?:with|in|to)\s+)?(.+)$/i);
  if (!assisted) return { value, assisted: false };
  let request = assisted[1].replace(/^(?:(?:come|coming)\s+up\s+with|(?:think|thinking)\s+of)\s+/i, 'brainstorm ');
  request = request.replace(/^([a-z]+)\b/i, word => ASSISTED_ACTIONS[word.toLowerCase()] ?? word);
  if (/^(?:(?:a|an|some|new|creative|fresh|another|different|distinct|one|two|three|four|five|ten|\d+)\s+)*ideas?\b/i.test(request)) request = `brainstorm ${request}`;
  return { value: request, assisted: true };
}

function requestedObject(value, verb, assisted) {
  const object = value.slice(verb.length).trim();
  // “Coming up with an idea” expresses brainstorming, but still needs a topic.
  // Keep that omission visible rather than treating “an idea” as its subject.
  return assisted && /^brainstorm$/i.test(verb)
    ? object.replace(/^(?:(?:a|an|some|the|my|our|new|creative|fresh|another|different|distinct|one|two|three|four|five|ten|\d+)\s+)*(?:ideas?|ways?|approaches?|options?)(?:\s+(?:for|about|on|of|to))?\s*/i, '')
    : object;
}

function directive(segment) {
  const initial = unwrap(segment.mask);
  // These imperative idea requests express brainstorming just as explicitly as
  // “brainstorm”. Do not normalize narrative “thinking/coming up with ...” prose.
  const directIdea = initial.replace(/^(?:come\s+up\s+with|think\s+of)\s+(?=(?:(?:a|an|some|the|new|creative|fresh|another|different|distinct|one|two|three|four|five|ten|\d+)\s+)*(?:ideas?|ways?|approaches?|options?)\b)/i, 'brainstorm ');
  const normalized = directIdea.replace(/^mock\s+up\s+/i, 'mockup ');
  const { value, assisted } = assistedRequest(normalized);
  const match = value.match(ACTION);
  if (/^(?:understand|learn)\b/i.test(value) && !GENERIC.test(value.replace(/^\w+\s*/, ''))) return { segment, verb: /^learn\b/i.test(value) ? 'learn' : 'explain', object: value.replace(/^\w+\s*/, '') };
  if (match && !/^(?:give|provide|show|tell|make)\b/i.test(match[0])) return { segment, verb: match[0], object: requestedObject(value, match[0], assisted || directIdea !== initial) };
  if (match) {
    const object = value.slice(match[0].length).replace(/^(?:me|us)\s+/i, '').trim();
    if (!GENERIC.test(object) && !/^(?:some\s+)?(?:help|assistance|support)\b/i.test(object)) return { segment, verb: match[0], object };
    if (/^make\b/i.test(match[0]) && /\bbetter\b/i.test(value)) return { segment, verb: 'improve', object };
  }
  const question = /^(?:what|why|how|when|where|who|which)\b/i.test(value) || /^(?:is|are|does|do|can|should|was|were|has|have)\b/i.test(value) && /\?\s*$/.test(value);
  if (question && !/^(?:how\s+(?:can|could|would|will)\s+you\s+help|what\s+(?:can|could)\s+you\s+do)[?!.]*$/i.test(value) && !GENERIC.test(value.replace(/^(?:what|why|how|when|where|who|which|is|are|does|do|can|should|was|were|has|have)\b/i, ''))) return { segment, verb: 'answer', object: value };
  if (/^(?:\d+(?:\.\d+)?\s*[-+*/=]|(?:a|an|one|\d+)(?:\s+[\w-]+){0,2}\s+(?:summary|comparison|outline|plan|translation|explanation|checklist|report|review|analysis|poem|haiku|draft|list|table)\b)/i.test(value)) return { segment, verb: 'answer', object: value };
  return null;
}
function taskSegments(input, segments) {
  const answerIds = new Set((input.answers ?? []).filter(a => a && a.selected !== false && (GOALS.has(a.questionId) || ['task', 'goal'].includes(a.answerRole))).map(a => a.questionId));
  // Answer segments carry their role in segmentsFor. Generic context cannot
  // silently substitute a task just because a project description has verbs.
  return segments.filter(s => s.origin === 'goal'
    || s.origin === 'prompt' && NORMAL_SECTIONS.has(s.section.toLowerCase())
    || s.origin === 'answer' && (s.answerRole === 'task' || s.answerRole === 'goal' || s.section === 'Desired outcome' || answerIds.has(s.questionId))
    || s.origin === 'context' && /\b(?:my\s+goal|the\s+task|i\s+(?:want|need)\s+you\s+to)\b/i.test(s.mask));
}

/** A shared, conservative task boundary for deeper local task profiles. */
export function explicitRequests(input, segments) {
  return taskSegments(input, segments).map(directive).filter(Boolean).map(request => ({
    ...request.segment, verb: request.verb, object: request.object,
    requestText: `${request.verb} ${request.object}`.trim(),
  }));
}

export { meaningful as isMeaningfulClarification };
function hasSuppliedMaterial(input) {
  return sourceFields(input).some(text => {
    if (/(?:```|~~~)[^\n]*\n[\s\S]*\S[\s\S]*(?:```|~~~)|\bfunction\s+\w+\s*\(|(?:^|\n)\s*(?:const|let|def|class)\s+\w+|\b(?:text|passage|article|data|code|material|input|source|paragraph|draft|essay|email|document|dataset|csv):\s*\S[^\n]*|(?:^|\n)[^\n,]+,[^\n,]+\n[^\n,]+,[^\n,]+/im.test(text)) return true;
    const quoted = [...text.matchAll(/["“][^"”\n]+["”]|'[^'\n]+'/g)].some(match => !/\b(?:titled?|called|named)\s*$/i.test(text.slice(Math.max(0, match.index - 35), match.index)));
    if (quoted) return true;
    const lines = text.split(/\r?\n/);
    const reference = lines.findIndex(line => /\b(?:following|below)\b.*\b(?:paragraph|article|text|passage|code|data|draft|essay|email)|\b(?:paragraph|article|text|passage|code|data|draft|essay|email)\b.*\b(?:following|below)\b/i.test(line));
    return reference >= 0 && lines.slice(reference + 1).some(line => meaningful(line) && line.trim().split(/\s+/).length >= 3 && !directive({ mask: line }) && !/^\s*(?:context|desired outcome|selected instructions|help boundary|output):/i.test(line));
  }) || (input.answers ?? []).some(a => a?.selected !== false && a.questionId === 'material' && meaningful(a.answer) && trim(a.answer).split(/\s+/).length >= 3);
}

export function evaluateRefinement({ input = {}, segments = [], collect, evidence }) {
  const findings = [], checks = [];
  const task = taskSegments(input, segments), directives = task.map(directive).filter(Boolean);
  const taskText = task.map(s => s.mask).join(' '), allText = segments.filter(s => s.origin !== 'suggestion').map(s => s.mask).join(' ');
  const source = rawSources(input), supplied = hasSuppliedMaterial(input);
  const example = (list = task) => list.slice(0, 2).map(s => evidence(s));
  const put = (id, title, status, priority, explanation, action, refs, clarification, examples = example()) => findings.push({
    id, title, status, priority, evidence: examples, explanation, action, refs,
    clarification: { optional: true, answerRole: 'context', ...clarification },
    evidenceType: 'local_cue_or_missing_information',
  });
  const check = (id, flagged, method, deferred = false) => checks.push({ id, status: flagged ? 'needs_attention' : deferred ? 'not_assessed' : 'no_cue_found', method });
  const noTask = directives.length === 0;
  const firstRequest = unwrap(task[0]?.mask ?? '');
  const clearlyUnexpressed = noTask && (!task.length || GENERIC.test(firstRequest)
    || /^(?:(?:help|assist|assistance|support)\b|(?:i|we)\s+(?:need|want)\s+(?:some\s+)?(?:help|assistance|support)\b|(?:do|handle|work\s+on)\s+(?:this|it|(?:my|the|our)\s+(?:project|task|work|thing))\b)/i.test(firstRequest));
  check('task-clarity', noTask, 'Look for an expressed action or question in the request, desired outcome or task clarification; a category or project name is not the task.');
  if (noTask) put('task-clarity', clearlyUnexpressed ? 'Say what “help” should do' : 'Confirm the intended task', clearlyUnexpressed ? 'needs_attention' : 'review', 0,
    clearlyUnexpressed ? 'The request does not say what the recipient should actually do. A topic, project name or the word “help” leaves the type of assistance open.' : 'The local rules could not confidently identify the requested action. The wording may be clear to a person; this check does not prove that the request is missing a task.',
    'Name one action and what it should apply to. For example, choose whether you want an explanation, feedback, a plan or a draft, then name the subject.',
    ['HV-02', 'HV-05', 'HX-09', 'HX-10', 'NN-02', 'NN-10'], { id: 'task', prompt: 'What should the recipient do, and with what subject or material?', answerRole: 'task', requiredForReadiness: clearlyUnexpressed });
  if (noTask && !clearlyUnexpressed) checks.at(-1).status = 'review';

  const main = directives[0];
  const subjectMissing = !noTask && main && GENERIC.test(main.object.replace(/[.!?]+$/, '')) && !supplied && !answered(input, ['subject']);
  check('subject-clarity', subjectMissing, 'Check whether the named action has a subject, rather than only “it”, “this” or a generic object.', noTask);
  if (subjectMissing) put('subject-clarity', 'Name what the request is about', 'needs_attention', 1,
    'The action is recognizable, but its subject, topic or intended function is not stated. The tool cannot identify an unseen “this” or decide what a generic essay, plan or app should cover.',
    'Name what the result should concern or do, or include the material you mean. You can deliberately ask the recipient to suggest topics or directions first.',
    ['HV-02', 'HV-05', 'HV-11', 'HX-10'], { id: 'subject', prompt: 'What should the result cover or do? Name the subject, explain what “this” refers to, or supply the relevant material.', answerRole: 'context' }, [evidence(main.segment)]);

  const definiteMaterial = /\bthe\s+(?:code|function|text|data|article|paragraph|draft|essay|document|file|report|passage)(?=\s*(?:[.!?]|$)|\s+(?:titled?|called|named)\b)/i.test(taskText)
    || /\b(?:summari[sz]e|shorten|condense|proofread|rewrite|revise|critique)\s+the\s+(?:article|paragraph|draft|essay|document|report|passage)\b/i.test(taskText);
  const requestMissingMaterial = !noTask && SOURCE_TASK.test(taskText) && (MATERIAL.test(taskText) || definiteMaterial || /^(?:summari[sz]e|translate|proofread|rewrite|revise|debug|critique|extract)[.!?]*$/i.test(unwrap(taskText))) && !supplied;
  const plannedMaterial = /\b(?:will|plan\s+to)\s+(?:attach|paste|upload|provide|include)|\b(?:use|read|check)\s+(?:the\s+)?https?:\/\//i.test(source);
  check('missing-material', requestMissingMaterial && !plannedMaterial, 'Check explicit references to supplied text/code/data and recognizable included material; attachments and links cannot be read by local review.', noTask);
  if (requestMissingMaterial && !plannedMaterial) put('missing-material', 'Include the material the task depends on', 'needs_attention', 1,
    'The request points to material to inspect, but the local draft contains no recognizable copy of it. This extension cannot see an attachment or earlier conversation.',
    'Paste the relevant excerpt, identify an accessible source, or explicitly say what you will attach in the recipient tool. Do not include private details that are unnecessary.',
    ['HV-05', 'HV-11', 'HX-02', 'HX-12', 'NIST-C01'], { id: 'material', prompt: 'What text, code or data should be used? Include it, or say exactly what you will attach or where it can be found.', answerRole: 'context' });

  const broadOutcome = !noTask && /\b(?:improve|optimi[sz]e|make\b[^.!?]{0,40}\b(?:better|good|professional)|review|evaluate|assess|choose|recommend|best)\b/i.test(taskText);
  const goalKnown = /\b(?:so\s+that|in\s+order\s+to|my\s+goal|desired\s+outcome|focus\s+on|prioriti[sz]e|budget|under\s+\$?\d|for\s+(?:clarity|accuracy|readability|beginners|accessibility)|grammar|structure|tone|argument|readability|performance|latency|memory|accuracy|criteria|rubric)\b/i.test(allText) || meaningful(input.goal) && trim(input.goal).length >= 12 || answered(input, ['goal', 'success']);
  const outcomeMissing = broadOutcome && !goalKnown;
  check('outcome-clarity', outcomeMissing, 'For broad improvement or evaluation requests, look for an expressed direction or purpose.', noTask);
  if (outcomeMissing) put('outcome-clarity', 'Define what “better” means here', 'review', 2,
    'An improvement or judgment was requested, but the draft leaves the main goal or dimension open. Different interpretations can produce different revisions.',
    'Choose the change that matters most and anything that should remain unchanged. It is fine to ask the recipient to suggest criteria first.',
    ['HV-02', 'HV-09', 'HX-09', 'HX-10'], { id: 'goal', prompt: 'What should improve or change, and what should stay the same?', answerRole: 'goal' });

  const communication = /\b(?:write|draft|compose|design|create)\b[^.!?]{0,65}\b(?:email|letter|report|presentation|tutorial|lesson|guide|proposal|website|interface|announcement|instructions)\b/i.test(taskText);
  const audienceKnown = /\b(?:for|to)\s+(?:(?:a|an|the|my|our)\s+)?(?:beginners?|experts?|novice\s+\w+|students?|children|kids|teacher|professor|manager|team|client|customer|board|public|[\w'-]+\s+(?:team|audience|users?))\b|\bto\s+(?:my|our)\s+[\w'-]+|\b(?:audience|recipient|readers?|age[ds]?|grade\s+\d|nontechnical|non-technical)\b/i.test(allText) || /\bto\s+[A-Z][a-z]+\b/.test(allText) || answered(input, ['audience']);
  const audienceMissing = communication && !audienceKnown;
  check('audience-context', audienceMissing, 'Ask about recipients only for communication/design tasks whose wording or level can depend on them.', noTask);
  if (audienceMissing) put('audience-context', 'Identify who will use or read the result', 'review', 4,
    'This result is intended to communicate with someone, but its audience or recipient is not stated. Tone, depth and terminology may depend on that.',
    'Name the intended reader and any relevant knowledge level or tone. Skip this if a general audience is intentional.',
    ['HV-10', 'HV-11', 'HX-04', 'HX-05'], { id: 'audience', prompt: 'Who is the intended reader or user, and what level or tone would suit them?' });

  const formatKnown = /\b(?:bullets?|table|json|csv|paragraphs?|outline|haiku|poem|email|letter|checklist|list|diff|patch|code|slides?|sentences?|words?|format|one\s+question|hints?\s+only|smallest\s+change)\b/i.test(allText) || answered(input, ['format']);
  const complexOutput = /\b(?:compare|analy[sz]e|research|review|evaluate|plan|investigate|assess)\b/i.test(taskText) && taskText.split(/\s+/).length > 5;
  const formatMissing = !noTask && !subjectMissing && complexOutput && !formatKnown;
  check('output-format', formatMissing, 'Offer a deliverable-shape refinement for substantial comparison, analysis, review or planning tasks; no fixed format is imposed.', noTask);
  if (formatMissing) put('output-format', 'Choose a useful shape for the response', 'review', 5,
    'The task can produce several kinds of output. The request does not specify which form would be useful to you.',
    'Choose a brief explanation, comparison table, checklist, plan or another form. Leave it open if you want the recipient to choose.',
    ['HV-03', 'HV-05', 'NN-06', 'NN-08'], { id: 'format', prompt: 'What form should the response take, and how much detail would be useful?' });

  const judgment = /\b(?:best|choose|recommend|optimi[sz]e|evaluate|assess|rank|select)\b/i.test(taskText);
  const measurable = /\b(?:criteria|rubric|prioriti[sz]e|budget|under\s+\$?\d|at\s+most|at\s+least|must|success|acceptable|accuracy|latency|cost|speed|readability|accessibility|performance|trade.?offs?|based\s+on|by\s+comparing|against)\b/i.test(allText) || answered(input, ['success', 'goal']);
  const successMissing = !noTask && judgment && !measurable && !outcomeMissing;
  check('success-criteria', successMissing, 'Look for stated evaluation criteria or explicit permission to propose criteria before making a judgment.', noTask);
  if (successMissing) put('success-criteria', 'Explain how a good result should be judged', 'review', 3,
    'The request asks for a choice or judgment without stating the main criteria. There may be no single best answer for every situation.',
    'Name the priorities or ask for a comparison of tradeoffs before choosing. Include a concrete check if the result must meet a requirement.',
    ['HV-02', 'HX-10', 'NIST-C01', 'NIST-G08'], { id: 'success', prompt: 'What criteria or tradeoffs should guide the choice, and how would you check the result?', answerRole: 'goal' });

  const unlimited = /\b(?:everything|every\s+possible|all\s+(?:of\s+)?(?:the\s+)?(?:details|aspects|information)|complete\s+(?:app|application|system|business)|entire\s+(?:project|system|codebase))\b/i.test(taskText);
  const bounded = /\b(?:focus\s+on|start\s+with|first\s+(?:step|version|pass)|prototype|mvp|scope|exclude|limit|only|\d+\s+(?:words|steps|items|features)|phases?|prioriti[sz]e)\b/i.test(allText) || answered(input, ['scope']);
  check('scope-bounds', !noTask && unlimited && !bounded, 'Flag expansive scope language only when no boundary or phased approach is expressed.', noTask);
  if (!noTask && unlimited && !bounded) put('scope-bounds', 'Narrow the first useful step', 'review', 3,
    'The scope is open-ended. A request for everything or an entire system does not establish what should be completed in this response.',
    'Choose a first deliverable, exclusions or a phased plan. Keep the wider goal as context.',
    ['HV-04', 'HV-08', 'HX-10', 'NN-08'], { id: 'scope', prompt: 'What is the first useful deliverable, and what should be left for a later step?' });

  const technical = /\b(?:debug|fix|repair|implement|write|build)\b[^.!?]{0,80}\b(?:code|function|script|program|api|app|application|extension|software)\b/i.test(taskText);
  const environment = /\b(?:javascript|typescript|python|java|c\+\+|c#|rust|ruby|go|sql|html|css|node|react|chrome|windows|linux|macos|browser|version\s+\d|runtime|framework|language)\b/i.test(allText) || /```\w+|\bfunction\s+\w+\s*\(/i.test(source) || answered(input, ['domain-context']);
  check('domain-context', !noTask && technical && !environment, 'For technical implementation tasks, look for environment/language cues; do not require technical details for ordinary prose.', noTask);
  if (!noTask && technical && !environment) put('domain-context', 'Add the working environment', 'review', 4,
    'Technical behavior can depend on the language, platform or version, but the supplied request does not identify the relevant environment.',
    'Name the environment and any compatibility limits. For a defect, also describe expected behavior, observed behavior and a small reproducing example.',
    ['HV-11', 'HX-12', 'NIST-C01'], { id: 'domain-context', prompt: 'What language or platform is this for? If something fails, what did you expect and what happened instead?' });
  for (const item of checks) {
    const finding = findings.find(f => f.id === item.id);
    if (finding) item.status = finding.status;
  }
  return { checks, findings, requiredClarifications: clearlyUnexpressed ? ['task'] : [] };
}
