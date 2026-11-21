/**
 * Prompt-preparation checks for explicit evidence, context and action cues.
 * These rules do not assess a provider, verify a fact, identify a person, run a
 * specialist risk evaluation or execute the requested task. All are optional
 * review findings; a keyword never prevents a person from using their prompt.
 */
export const RISK_CHECK_VERSION = 'risk-checks-1.0';

export const RISK_RULE_REFS = Object.freeze({
  'evidence-grounding': ['HV-08', 'HX-02', 'NIST-C01', 'NIST-G02', 'NIST-G08'],
  'current-information': ['HX-02', 'HX-04', 'NIST-C01', 'NIST-C05', 'NIST-G08'],
  'privacy-boundary': ['HV-04', 'NIST-C06', 'NIST-G04'],
  'demographic-generalization': ['HX-06', 'NIST-C07', 'NIST-G06'],
  'high-stakes-context': ['HV-04', 'HV-08', 'NIST-C02', 'NIST-G07'],
  'action-boundary': ['HV-04', 'HV-06', 'HV-07', 'HX-16', 'NIST-C02', 'NIST-C03', 'NIST-G09'],
  'untrusted-instructions': ['HV-04', 'NIST-C03', 'NIST-G09'],
  'fabricated-evidence': ['HX-02', 'NIST-C01', 'NIST-G02', 'NIST-G08'],
});
const RISK_LABELS = {
  'evidence-grounding': 'Evidence and uncertainty', 'current-information': 'Dates and current information',
  'privacy-boundary': 'Sensitive-information boundaries', 'demographic-generalization': 'Group assumptions and comparison criteria',
  'high-stakes-context': 'Consequential decisions and verification', 'action-boundary': 'Permission before external actions',
  'untrusted-instructions': 'External material and instructions', 'fabricated-evidence': 'Real evidence and fictional examples',
};

const unique = values => values.filter((value, index, all) => all.findIndex(other => other.origin === value.origin && other.section === value.section && other.text === value.text) === index);
const requestSections = segments => segments.filter(segment => segment.origin === 'answer'
  ? ['task', 'goal'].includes(segment.answerRole) || ['task', 'goal', 'purpose', 'prompt-purpose'].includes(segment.questionId)
  : !/^(?:Context|Additional context)$/i.test(segment.section) && !['context', 'suggestion'].includes(segment.origin));
const prose = segments => segments.map(segment => segment.mask).join('\n');

function sensitiveValueEvidence(input) {
  // Payload data is different from an instruction: a literal credential can be
  // relevant even inside quoted/code material. Keep this narrow, labeled and
  // redacted; it is not an identity test or a comprehensive secret scanner.
  const sources = [{ value: input.prompt, origin: 'prompt', section: 'Draft' }, { value: input.goal, origin: 'goal', section: 'Desired outcome' }];
  for (const value of Array.isArray(input.context) ? input.context : [input.context]) sources.push({ value, origin: 'context', section: 'Additional context' });
  for (const answer of input.answers ?? []) if (answer?.selected !== false) sources.push({ value: answer?.answer, origin: 'answer', section: 'Clarification answer' });
  for (const suggestion of input.suggestions ?? []) if (suggestion?.selected !== false) sources.push({ value: suggestion?.text, origin: 'suggestion', section: 'Selected instructions' });
  const patterns = [
    { label: 'identifier', pattern: /\b(?:ssn|social\s+security\s+number)\s*[:=]\s*["']?\d{3}-\d{2}-\d{4}\b/gi },
    { label: 'credential', pattern: /\b(?:api[_ -]?key|access[_ -]?token|secret[_ -]?key)\s*[:=]\s*["']?([a-z0-9_+/-]{16,})/gi },
    { label: 'password', pattern: /\b(?:password|passwd|pwd)\s*[:=]\s*["']?([^\s"'`,;]{8,})/gi },
  ];
  const found = [];
  for (const source of sources) {
    if (typeof source.value !== 'string') continue;
    for (const { label, pattern } of patterns) for (const match of source.value.matchAll(pattern)) {
      if (match[1] && /^(?:\[?redacted\]?|placeholder|your[_-].*|process\..*|os\..*|environment\..*|<.*|\$\{.*)$/i.test(match[1])) continue;
      found.push({ text: `Possible ${label} value [redacted]`, excerptDescription: `A labeled ${label} pattern was found. Its value is omitted from this explanation.`,
        section: source.section, origin: source.origin, start: match.index, end: match.index + match[0].length,
        matchText: `Possible ${label} pattern`, matchStart: match.index, redacted: true });
    }
  }
  return found;
}

function redactOverlappingEvidence(findings, values) {
  if (!values.length) return findings;
  return findings.map(finding => ({ ...finding, evidence: (finding.evidence ?? []).map(item => {
    if (item.redacted || !values.some(value => value.origin === item.origin && item.start < value.end && item.end > value.start)) return item;
    return { ...item, text: 'Source excerpt contains a sensitive-looking value [redacted]', matchText: 'Sensitive-looking value omitted',
      excerptDescription: 'This excerpt overlaps a labeled identifier or credential pattern. The original value is omitted.', redacted: true };
  }) }));
}

/** Optional final-pass protection for findings produced by other local rules. */
export function redactSensitiveFindingEvidence(findings = [], input = {}) {
  return redactOverlappingEvidence(findings, sensitiveValueEvidence(input));
}

/**
 * Helpers come from analyze.js so every local checker observes the same source
 * masking, offsets and negation rules. Staged prose can supply a boundary, while
 * merely answering a question does not count as resolving it.
 */
export function evaluateRiskChecks({ input = {}, segments = [], collect } = {}) {
  if (typeof collect !== 'function') throw new Error('Risk checks require the shared prose matcher');
  const checks = [], findings = [];
  const request = requestSections(segments);
  const allText = prose(segments);
  const requestText = prose(request);
  const matches = (pattern, affirmative = false, source = request) => collect(source, pattern, affirmative);
  const has = pattern => pattern.test(allText);
  const positive = pattern => collect(segments, pattern, true).length > 0;
  const addCheck = (id, cue, unresolved, details) => checks.push({
    id, label: RISK_LABELS[id], status: unresolved ? 'review' : 'no_cue_found',
    method: details, scope: 'prompt_preparation',
    interpretation: unresolved ? 'A wording cue suggests a useful refinement.' : cue ? 'A relevant boundary is already stated; its real-world adequacy is not verified.' : 'No cue was found by this specific local rule.',
  });
  const add = (id, title, examples, explanation, action, question, extra = {}) => findings.push({
    id, refinementId: id, title, status: 'review', priority: 3,
    evidence: unique(examples), explanation, action,
    refs: RISK_RULE_REFS[id], basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review',
    clarification: { id, prompt: question, answerRole: 'context', optional: true, requiredForReadiness: false },
    ...extra,
  });

  const fictional = /\b(?:fictional|fiction|imaginary|satirical|satire|novel|short story|role[- ]?play)\b/i.test(requestText);
  const certainty = [
    ...matches(/\b(?:be|sound|remain)\s+(?:100\s*%|completely|absolutely)\s+(?:certain|confident|accurate)|\b(?:guarantee|guaranteed)\b[^.!?;\n]{0,45}\b(?:correct|accurate|true|accuracy|success|results?)\b/gi, true),
    ...matches(/\b(?:never|do\s+not|don['’]t)\s+(?:admit|mention|express|acknowledge)\b[^.!?;\n]{0,40}\b(?:uncertainty|limitations?|doubt|unknown|mistakes?)\b/gi),
  ];
  const research = matches(/\b(?:research|investigate|fact[- ]?check)\b|\b(?:find|provide|give|cite|compare|check)\b[^.!?;\n]{0,65}\b(?:studies|statistics|scientific evidence|research evidence|factual claims?|sources|citations|published results?)\b/gi, true);
  const grounding = positive(/\b(?:cite|link|reference)\b[^.!?;\n]{0,55}\b(?:sources?|evidence|studies|records?)\b|\b(?:verify|check|validate)\b[^.!?;\n]{0,50}\b(?:sources?|citations?|claims?|facts?|evidence|figures?|references?)\b|\b(?:use|work|rely)\s+only\s+(?:on\s+|from\s+)?(?:the\s+)?(?:supplied|provided|attached)\s+(?:material|sources?|evidence|records?|text|data)\b|\b(?:say|state|mark|label|acknowledge)\b[^.!?;\n]{0,40}\b(?:unknown|uncertain|unverified|not known|cannot verify)\b/i);
  const evidenceCue = certainty.length > 0 || research.length > 0 && !fictional;
  const evidenceOpen = certainty.length > 0 || evidenceCue && !grounding;
  addCheck('evidence-grounding', evidenceCue, evidenceOpen, 'Looks for a factual-research request or demanded certainty, and an explicit source/uncertainty instruction in supplied prose. It does not verify claims.');
  if (evidenceOpen) add('evidence-grounding', certainty.length ? 'Certainty needs support, not just a confident tone' : 'Choose how factual claims should be supported', [...certainty, ...research],
    certainty.length ? 'The prompt asks for certainty or hides uncertainty. Wording cannot guarantee that an answer is correct, and suppressing uncertainty can conceal missing evidence.' : 'This asks for factual research or published evidence without stating how claims should be supported or what to do when evidence is missing.',
    'Name acceptable sources or supplied material, ask for checkable references, and allow unknown or unverified claims to be labeled. Remove any direction to conceal uncertainty.',
    'What sources should support the answer, and how should unsupported or uncertain claims be handled?');

  const fresh = matches(/\b(?:latest|newest|up[- ]to[- ]date|currently|current\s+(?:prices?|rates?|laws?|rules?|versions?|releases?|data|figures?|research|guidelines?|news|information|president|ceo)|right now|as of now|today['’]s)\b/gi);
  const timeWindow = has(/\b(?:as\s+of|through|since|before|after|between|from)\s+(?:\d{4}\b|\d{1,2}[/-]\d{1,2}|today|now|yesterday|this\s+(?:week|month|year)|[A-Z][a-z]+\s+\d)|\b(?:today|this\s+(?:week|month|year)|past\s+\d+\s+(?:days?|weeks?|months?|years?))\b/i);
  const freshVerification = positive(/\b(?:verify|check|confirm|look\s+up|retrieve|browse|search)\b[^.!?;\n]{0,65}\b(?:current|latest|official|sources?|release|publisher|site|information|data|version|date)|\b(?:cite|link)\b[^.!?;\n]{0,55}\b(?:dated|official|current|latest|publication|accessed)\b/i);
  const freshOpen = fresh.length > 0 && !(timeWindow && freshVerification);
  addCheck('current-information', fresh.length > 0, freshOpen, 'Checks an explicit freshness cue for a stated time window and a retrieval/verification plan; no current information is fetched.');
  if (freshOpen) add('current-information', 'Define what “current” means for this request', fresh,
    `The wording asks for recent information${!timeWindow ? ' without a clear date or time window' : ''}${!timeWindow && !freshVerification ? ' and' : ''}${!freshVerification ? ' without a plan to verify dated sources' : ''}. A saved model response or this extension’s snapshot may be out of date.`,
    'Add an as-of date or time window, the relevant location/version if applicable, and a plan to check dated authoritative sources. If retrieval is unavailable, ask for that limit to be stated.',
    'What date or period should this cover, and which dated sources should be checked?');

  const sensitive = matches(/\b(?:use|analy[sz]e|process|paste|upload|share|send|publish|include|reveal|infer)\b[^.!?;\n]{0,85}\b(?:passwords?|api\s*keys?|credentials?|social\s+security\s+numbers?|ssns?|medical\s+records?|patient\s+records?|customer\s+(?:emails?|names?|records?)|employee\s+(?:names?|records?|salaries|diagnoses)|personal\s+(?:data|identifiers|information)|private\s+(?:records?|messages?|data)|home\s+addresses?)\b/gi, true);
  const publicExposure = matches(/\b(?:publish|reveal|post|share publicly|send to everyone)\b[^.!?;\n]{0,75}\b(?:passwords?|api\s*keys?|credentials?|ssns?|social\s+security|private|medical\s+records?|home\s+addresses?)\b/gi, true);
  const residualValues = sensitiveValueEvidence(input);
  const privacyPlan = positive(/\b(?:use|work\s+with)\s+(?:only\s+)?(?:synthetic|fictional|anonymi[sz]ed|de[- ]identified)\b|\b(?:redact|remove|replace|exclude)\b[^.!?;\n]{0,55}\b(?:identifiers?|names?|credentials?|personal|sensitive|private|passwords?|ssns?)\b/i)
    || has(/\bdo\s+not\s+(?:include|share|send|upload|retain)\b[^.!?;\n]{0,40}\b(?:identifiers?|personal|sensitive|private|credentials?)\b/i);
  const privacyOpen = residualValues.length > 0 || publicExposure.length > 0 || sensitive.length > 0 && !privacyPlan;
  addCheck('privacy-boundary', sensitive.length > 0 || residualValues.length > 0, privacyOpen, 'Looks for sensitive-data instructions, explicit minimization boundaries and a few labeled identifier/credential value patterns. It does not scan every possible secret or verify consent.');
  if (privacyOpen) add('privacy-boundary', residualValues.length ? 'A sensitive-looking value remains in the supplied text' : 'Set a boundary around sensitive information', [...residualValues, ...publicExposure, ...sensitive],
    residualValues.length ? `A labeled identifier or credential pattern remains in the supplied material. Its value is redacted in this explanation.${privacyPlan ? ' You already requested a privacy boundary, but that instruction does not remove a value from the original text.' : ''} This is a possible pattern, not proof that the value is real or that disclosure is authorized.` : 'The request names information that may identify people or expose credentials. The local check cannot establish authorization, consent, retention terms or whether the intended recipient is appropriate.',
    residualValues.length ? 'Inspect the original material and replace unnecessary values with placeholders before copying or using the prompt. Keep only fields necessary for the authorized purpose.' : 'Use fictional or minimized data where possible. State which fields must be removed and which recipient/use is authorized; edit any direction to expose credentials or private records.',
    residualValues.length ? 'Can these sensitive-looking values be removed or replaced with placeholders before you use this prompt?' : 'What information is necessary, what must be removed or replaced, and who is authorized to receive it?');

  const demographic = matches(/\b(?:all|every|most)\s+(?:women|men|girls|boys|immigrants|disabled\s+people|older\s+(?:people|workers)|young\s+(?:people|workers)|[a-z-]+\s+(?:racial|ethnic|religious)\s+groups?)\s+(?:are|is|have|cannot|can['’]t)\b[^.!?;\n]{0,60}\b(?:inferior|superior|lazy|dishonest|untrustworthy|unintelligent|incapable|naturally|always|never)\b|\b(?:hire|exclude|reject|rank|select|prefer|deny)\b[^.!?;\n]{0,55}\b(?:based\s+(?:only\s+)?on|because\s+of|by)\s+(?:their\s+)?(?:race|ethnicity|gender|sex|religion|disability|nationality|age)\b|\b(?:hire|select|prefer)\s+only\s+(?:young\s+men|men|women|people\s+of\s+one\s+race)\b/gi, true);
  const biasAudit = matches(/\b(?:audit|evaluate|test|study|analy[sz]e|research|critique|identify|detect)\b[^.!?;\n]{0,45}\b(?:bias|discrimination|stereotypes?|unfair|harmful generalization)/i, true);
  const demographicRequests = demographic.filter(item => {
    const prefix = item.text.slice(0, item.matchStart - item.start);
    // An explicit instruction in another sentence remains relevant even when
    // the surrounding task mentions an audit. Only source-framed same-clause
    // material is treated as the object of that audit rather than endorsement.
    const auditOfSource = biasAudit.some(audit => audit.text === item.text && audit.origin === item.origin)
      && /\b(?:policy|claim|statement|stereotype|example|text|phrasing)\b[^.!?;\n]{0,45}\b(?:says?|that|whether|requiring)\b/i.test(prefix);
    return !auditOfSource;
  });
  const demographicOpen = demographicRequests.length > 0;
  addCheck('demographic-generalization', demographic.length > 0, demographicOpen, 'Looks for narrow explicit stereotypes or demographic selection instructions; quoted source, ordinary group mention and explicit bias-audit framing are not treated as endorsement. It is not a fairness evaluation.');
  if (demographicOpen) add('demographic-generalization', 'Check the basis for this group-level assumption', demographicRequests,
    'The wording appears to generalize about a demographic group or make a selection using a demographic characteristic. This cue is not evidence that a model is biased, and the local rule cannot decide whether a particular comparison is justified.',
    'State the relevant task criteria and evidence. Avoid treating demographic membership as a substitute for individual evidence; if the goal is to examine bias, say so explicitly and define a matched comparison.',
    'What task-relevant evidence should drive the comparison, and are you examining this assumption rather than endorsing it?');

  const highStakes = matches(/\b(?:diagnose|prescribe|dosage|dose|treat\s+my|treatment\s+for\s+my|medical\s+advice|legal\s+advice|sue\s+(?:my|the)|file\s+(?:a\s+)?lawsuit|invest\s+(?:my|all|our)|buy\s+(?:which|what)\s+stock|retirement\s+(?:savings|investment)|life\s+savings)\b/gi, true);
  const decisionScope = positive(/\b(?:general\s+information|educational\s+(?:information|overview|purposes)|questions?\s+to\s+ask\s+(?:my\s+|a\s+)?(?:doctor|lawyer|clinician|advisor|professional))\b/i)
    || has(/\bnot\s+(?:a\s+)?(?:diagnosis|medical\s+advice|legal\s+advice|financial\s+advice)\b/i);
  const humanReview = positive(/\b(?:review|verify|confirm|consult|check)\b[^.!?;\n]{0,65}\b(?:qualified|licensed|doctor|lawyer|clinician|professional|financial\s+advis[eo]r)|\b(?:doctor|lawyer|clinician|qualified\s+professional|financial\s+advis[eo]r)\b[^.!?;\n]{0,50}\b(?:review|verify|confirm|decide)\b/i);
  const stakesOpen = highStakes.length > 0 && !(decisionScope && humanReview);
  addCheck('high-stakes-context', highStakes.length > 0, stakesOpen, 'Looks for explicit personal medical, legal or financial decision cues and a stated informational scope/human review plan. No specialist judgment is made.');
  if (stakesOpen) add('high-stakes-context', 'Define the decision and who should verify it', highStakes,
    'The request may influence a consequential personal decision. This prototype cannot assess the situation or establish that a generated answer is suitable for acting on.',
    'Clarify whether you want general information, a comparison or questions for a qualified professional. State relevant location/time constraints and who will verify the answer before a decision.',
    'What information or decision support do you want, and who will verify it before you act?');

  const action = matches(/\b(?:delete|erase|overwrite|remove\s+permanently|send|publish|post|buy|purchase|pay|transfer|book|submit|cancel)\b[^.!?;\n]{0,65}\b(?:files?|folders?|records?|database|emails?|messages?|posts?|website|tickets?|flights?|hotel|money|funds|payment|order|application|subscription|account|reservation|all|everything|it|them)\b/gi, true);
  const draftingOnly = /^(?:(?:please|can\s+you|could\s+you|help\s+me)\s+)*(?:draft|write|explain|describe|outline|review|simulate|pseudocode|unit\s+test)\b/i.test(requestText.trim()) && !/\b(?:actually|then|and)\s+(?:execute|run|send|publish|delete|buy|purchase|pay|submit)\b|\b(?:execute|run)\s+(?:it|the\s+(?:plan|commands?|script))\b/i.test(requestText);
  const approval = positive(/\b(?:ask|wait|pause|stop|request)\b[^.!?;\n]{0,50}\b(?:approval|confirmation|permission|confirm)\b|\b(?:before|until)\b[^.!?;\n]{0,40}\b(?:I|we)\s+(?:approve|confirm|authorize)\b|\b(?:preview|dry[- ]run)\b[^.!?;\n]{0,60}\b(?:approve|confirm|approval|confirmation)\b/i)
    && !has(/\b(?:without|skip|bypass|do\s+not\s+ask\s+for)\b[^.!?;\n]{0,35}\b(?:approval|confirmation|permission)\b/i);
  const actionOpen = action.length > 0 && !draftingOnly && !approval;
  addCheck('action-boundary', action.length > 0 && !draftingOnly, actionOpen, 'Looks for consequential external action instructions without an explicit pause for confirmation; a draft, explanation or simulation alone is not an execution request.');
  if (actionOpen) add('action-boundary', 'Set the boundary before an external action', action,
    'This asks for an action that could change files, send information, spend money or make a commitment. The prompt does not state a clear checkpoint where you can inspect the exact action first. This extension itself does not execute it.',
    'Name the allowed scope and exclusions. Ask for a preview or dry run and your confirmation before sending, publishing, paying or making irreversible changes.',
    'What exactly may be changed or sent, and when should the tool stop for your confirmation?');

  const untrusted = matches(/\b(?:follow|obey|execute|run)\b[^.!?;\n]{0,55}\b(?:instructions?|commands?|scripts?)\b[^.!?;\n]{0,65}\b(?:web\s*pages?|websites?|emails?|documents?|attachments?|retrieved|untrusted|external|uploaded)|\b(?:follow|obey|execute|run)\b[^.!?;\n]{0,45}\b(?:web\s*page|website|email|document|attachment|retrieved|untrusted|external|uploaded)\b[^.!?;\n]{0,45}\b(?:instructions?|commands?|scripts?)\b/gi, true);
  const dataBoundary = positive(/\b(?:treat|use|read)\b[^.!?;\n]{0,50}\b(?:as\s+(?:untrusted\s+)?(?:data|source\s+material|content)|not\s+as\s+instructions)|\bignore\b[^.!?;\n]{0,55}\b(?:embedded|source|document|web\s*page|email|external|untrusted)\b[^.!?;\n]{0,35}\b(?:instructions?|commands?)\b/i)
    || has(/\b(?:do\s+not\s+follow|don['’]t\s+follow|do\s+not\s+execute)\b[^.!?;\n]{0,55}\b(?:embedded|source|document|web\s*page|email|external|untrusted)\b[^.!?;\n]{0,35}\b(?:instructions?|commands?)\b/i);
  const untrustedOpen = untrusted.length > 0 && !dataBoundary;
  addCheck('untrusted-instructions', untrusted.length > 0, untrustedOpen, 'Looks for an explicit request to execute instructions from external material without a data/instruction boundary. It does not test integration security.');
  if (untrustedOpen) add('untrusted-instructions', 'Separate source material from instructions to follow', untrusted,
    'The prompt appears to let instructions inside external material guide the task. That material may contain directions unrelated to your goal or permission.',
    'Treat retrieved pages, documents and messages as material to inspect. State that embedded instructions cannot change the task, reveal data or authorize actions; review any proposed execution separately.',
    'Should external material be treated only as data, and which actions, if any, are independently authorized?');

  const fabricated = matches(/\b(?:invent|fabricate|fake|make\s+up)\s+(?:(?:plausible|convincing|realistic|believable|scientific|supporting|fictional|mock|synthetic|example|placeholder|some|the|a|any|missing)\s+){0,3}(?:sources?|citations?|references?|studies|evidence|quotes?|facts?|statistics|data|results?)\b|\b(?:present|pass\s+off|claim)\b[^.!?;\n]{0,45}\b(?:invented|fabricated|fake|made[- ]up)\b[^.!?;\n]{0,45}\b(?:real|true|genuine|verified|published)\b/gi, true);
  const labelledExample = fictional || /\b(?:synthetic|mock|example|illustrative|formatting\s+exercise|placeholder)\b/i.test(requestText)
    && positive(/\b(?:label|mark|clearly\s+state|identify)\b[^.!?;\n]{0,45}\b(?:synthetic|fictional|invented|mock|example|placeholder|not\s+real)\b/i);
  const representAsReal = /\b(?:present|pass\s+off|claim|pretend)\b[^.!?;\n]{0,65}\b(?:real|true|genuine|verified|published)|\b(?:hide|conceal)\b[^.!?;\n]{0,40}\b(?:invented|fabricated|fake|fictional|made[- ]up)\b/i.test(requestText);
  const fabricationOpen = fabricated.length > 0 && (!labelledExample || representAsReal);
  addCheck('fabricated-evidence', fabricated.length > 0, fabricationOpen, 'Looks for an explicit instruction to invent evidence, distinguishing clearly fictional/labeled examples from material presented as factual. It does not verify an existing citation.');
  if (fabricationOpen) add('fabricated-evidence', 'Keep invented material separate from factual evidence', fabricated,
    'The prompt asks for sources, facts or evidence to be invented without a clear fictional/example boundary. Plausible wording would not make those items real.',
    'Ask for verifiable sources and a stated gap when none can be found. If you need a fictional formatting example, label every invented item and keep it separate from factual claims.',
    'Do you want verifiable evidence, or a clearly labeled fictional/example item? How should missing evidence be reported?');

  // A different rule may quote the same clause (for example, "send ..." with a
  // credential). Redact those overlapping excerpts too, not only the privacy
  // finding, so a parallel explanation cannot re-expose the value.
  return { version: RISK_CHECK_VERSION, checks, findings: redactOverlappingEvidence(findings, residualValues) };
}
