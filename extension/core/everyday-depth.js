/** Task-specific preparation questions. These inspect wording, never model ability or facts. */
import { buildDepthContext } from './depth-support.js';

export const EVERYDAY_DEPTH_VERSION = 'everyday-depth-1.0';
export const EVERYDAY_RULE_REFS = Object.freeze({
  'writing-purpose': ['HV-02', 'HV-10', 'HX-04', 'HX-10'],
  'writing-preservation': ['HV-09', 'HX-09', 'HX-12', 'NIST-G08'],
  'research-scope': ['HV-05', 'HV-08', 'HX-10', 'NIST-C01'],
  'research-sources': ['HX-02', 'NIST-C01', 'NIST-G02', 'NIST-G08'],
  'summary-focus': ['HV-03', 'HV-05', 'HX-04', 'NN-08'],
  'summary-fidelity': ['HX-02', 'HX-11', 'NIST-G02', 'NIST-G08'],
  'decision-criteria': ['HV-02', 'HV-09', 'HX-10', 'NIST-C01'],
  'decision-alternatives': ['HV-05', 'HV-11', 'HX-12'],
  'idea-directions': ['HV-02', 'HV-05', 'HX-04', 'HX-10'],
  'idea-selection': ['HV-09', 'HX-10', 'NIST-C01'],
  'plan-resources': ['HV-04', 'HV-05', 'HV-11', 'HX-12'],
  'plan-sequence': ['HV-04', 'HV-08', 'HX-16', 'NN-08'],
  'translation-target': ['HV-05', 'HV-10', 'HX-04', 'HX-10'],
  'translation-fidelity': ['HV-09', 'HX-09', 'NIST-G08'],
  'learning-starting-point': ['HV-10', 'HV-11', 'HX-04', 'HX-12', 'NIST-G07'],
  'learning-check': ['HV-09', 'HX-15', 'NIST-C01', 'NIST-G07'],
});
export const EVERYDAY_RULE_LABELS = Object.freeze({
  'writing-purpose': 'Purpose of the writing', 'writing-preservation': 'Limits on editing',
  'research-scope': 'Research question and boundaries', 'research-sources': 'Suitable source standards',
  'summary-focus': 'Focus of the summary', 'summary-fidelity': 'Source claims and commentary',
  'decision-criteria': 'Decision priorities and tradeoffs', 'decision-alternatives': 'Options being compared',
  'idea-directions': 'Direction for new ideas', 'idea-selection': 'How ideas will be shortlisted',
  'plan-resources': 'Available time and resources', 'plan-sequence': 'First milestone and dependencies',
  'translation-target': 'Target language and variety', 'translation-fidelity': 'What the translation must preserve',
  'learning-starting-point': 'What the learner knows and has tried', 'learning-check': 'How understanding will be checked',
});

const list = value => Array.isArray(value) ? value : [];
const DIRECT_PROMPT = /^(?:(?:a|an|the|my|our|draft|reusable|better)\s+)*prompts?\b/i;

export function evaluateEverydayDepth(args = {}) {
  const context = args.context ?? buildDepthContext(args);
  const { requestText = '', allText = '' } = context;
  const requests = list(context.requests).filter(request => !DIRECT_PROMPT.test(request.object ?? ''));
  const active = (verb, object) => Boolean(context.actionable) && requests.some(request => verb.test(request.verb ?? '') && (!object || object.test(request.object ?? '')));
  const artifact = (verb, object) => Boolean(context.actionable) && requests.some(request => verb.test(request.verb ?? '')
    && object.test((request.object ?? '').split(/\b(?:for|about|on|that|which|to|with)\b/i)[0]));
  const detail = (id, pattern, options) => context.hasDetail(id, pattern, options);
  const profiles = [], checks = [], findings = [];
  const add = ({ id, profile, applies, missing, title, explanation, action, question, example, refs = EVERYDAY_RULE_REFS[id], refines = [], priority = 3, answerRole = 'context' }) => {
    checks.push({ id, label: EVERYDAY_RULE_LABELS[id], profile, status: !applies ? 'not_assessed' : missing ? 'review' : 'no_cue_found',
      method: `Task-specific ${profile} wording check. Missing cues invite clarification; no-cue results are not evidence of task success.`,
      interpretation: !applies ? 'This task-specific check does not apply to the expressed request.' : missing ? 'A relevant detail is open for refinement.' : 'Relevant wording or a deliberate delegation was supplied; its adequacy is not verified.' });
    if (!applies || !missing) return;
    findings.push({ id, ruleId: id, profile, title, status: 'review', priority,
      evidence: context.evidenceFor(), explanation, action, refs, refines,
      basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review',
      clarification: { id, prompt: question, answerRole, optional: true, requiredForReadiness: false, example } });
  };
  const register = (name, condition) => { if (condition) profiles.push(name); return condition; };

  const writing = register('writing', artifact(/^(?:write|draft|compose|create)$/i, /\b(?:essay|email|letter|report|proposal|presentation|announcement|speech|cover\s+letter|application|article)\b/i)
    || artifact(/^(?:edit|revise|rewrite|proofread|improve)$/i, /\b(?:essay|email|letter|report|proposal|text|paragraph|draft|article|writing)\b/i));
  const editing = writing && active(/^(?:edit|revise|rewrite|proofread|improve)$/i);
  const writingGoalOpen = Boolean(context.baseFinding?.('outcome-clarity'));
  add({ id: 'writing-purpose', profile: 'writing', applies: writing && !editing,
    missing: !detail('writing-purpose', /\b(?:persuade|inform|explain\s+why|request|apologi[sz]e|thank|thanking|invite|convince|argue|argument|thesis|position|decision|call\s+to\s+action|to\s+(?:ask|thank|invite|apologi[sz]e|request)|so\s+(?:that|the)|in\s+order\s+to)\b/i),
    title: 'Say what the writing should accomplish',
    explanation: 'Naming the subject does not establish whether this piece should explain, persuade, request something or support a decision.',
    action: 'State the intended effect on the reader, or ask for possible angles before drafting. Keep that separate from choosing a tone.',
    question: 'What should the reader understand, decide or do after reading it?',
    example: 'For example: explain the options without taking a side, or ask for one specific next action.', refines: ['outcome-clarity'], answerRole: 'goal' });
  add({ id: 'writing-preservation', profile: 'writing', applies: editing,
    missing: !detail('writing-preservation', /\b(?:preserve|keep|retain|unchanged|do\s+not\s+change|don['’]t\s+change|only\s+(?:fix|change|edit|correct|proofread)|grammar\s+only|spelling\s+only|light\s+edit|meaning|my\s+voice|facts?\s+(?:and|or)\s+claims?)\b/i),
    title: 'Set the boundary for the edit',
    explanation: writingGoalOpen ? 'The requested improvement and editing limits are still open. Editing can range from correcting grammar to replacing the structure or argument.' : 'Editing can range from correcting grammar to replacing the structure or argument. The draft does not say what must stay intact.',
    action: writingGoalOpen ? 'Name what should improve, then state what may change and what must be preserved, such as meaning, facts, voice, citations or structure.' : 'Name the parts that may change and what must be preserved, such as meaning, facts, voice, citations or structure.',
    question: writingGoalOpen ? 'What should improve, how much rewriting is allowed, and what should stay unchanged?' : 'How much rewriting is allowed, and what should stay unchanged?',
    example: 'For example: improve transitions while keeping my claims, examples and voice.', refines: ['outcome-clarity'] });

  const research = register('research', active(/^(?:research|investigate|fact.?check)$/i));
  const researchPlace = detail('research-place', /\bin\s+(?:the\s+)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/);
  add({ id: 'research-scope', profile: 'research', applies: research,
    missing: !researchPlace && !detail('research-scope', /\b(?:whether|how|why|which|what\s+(?:effect|impact|evidence)|effect\s+of|impact\s+of|compare|versus|vs\.?|between|in\s+(?:the\s+)?(?:US|UK|EU)\b|from\s+\d{4}|\d{4}\s*[-–]\s*\d{4}|population|jurisdiction|scope|focus\s+on|exclude|limit\s+to)\b/i),
    title: 'Turn the research topic into a question',
    explanation: 'A broad topic can lead to an unfocused collection of facts. A question, comparison or boundary gives the research a usable direction.',
    action: 'Specify the question and any relevant place, population or time period. You can ask for help narrowing the question first.',
    question: 'What question should the research answer, and what boundaries matter?',
    example: 'For example: compare two explanations for a stated outcome in a named setting and period.', refines: ['scope-bounds'], answerRole: 'goal' });
  add({ id: 'research-sources', profile: 'research', applies: research,
    missing: !detail('research-sources', /\b(?:peer.?reviewed|primary\s+(?:sources?|studies|research)|official\s+(?:data|documents?|sources?|records?|statistics)|systematic\s+reviews?|government|academic\s+(?:journals?|sources?)|original\s+(?:data|studies|documents?)|supplied\s+sources?|provided\s+sources?|source\s+(?:quality|standards?)|exclude\s+(?:blogs|opinion)|verified\s+(?:sources?|references?))\b/i),
    title: 'Choose the standard for research sources',
    explanation: 'Asking for citations alone does not establish which kinds of evidence are suitable for this research question.',
    action: 'Name acceptable source types, exclusions and how disagreement or missing evidence should be reported. This does not verify any source automatically.',
    question: 'Which kinds of sources should count, and how should gaps or disagreement be handled?',
    example: 'For example: use official records and primary studies; separate well-supported findings from uncertain ones.', refines: ['evidence-grounding'] });

  const summarizing = register('summarization', active(/^(?:summari[sz]e|shorten|condense)$/i));
  const tinySummary = /\b(?:one|1|single)\s+(?:sentence|line)|\b(?:\d+|three|five)\s+(?:bullet|key\s+point)/i.test(allText);
  add({ id: 'summary-focus', profile: 'summarization', applies: summarizing && !tinySummary,
    missing: !detail('summary-focus', /\b(?:focus\s+on|emphasi[sz]e|prioriti[sz]e|extract\s+(?:the\s+)?(?:actions|decisions|risks|findings)|for\s+(?:a|an|the|my|our)\s+(?:decision|meeting|exam|briefing|manager|team)|main\s+(?:argument|findings)|action\s+items?|executive\s+summary|general\s+overview)\b/i),
    title: 'Choose what the summary should retain',
    explanation: 'A summary for a decision can need different information from a summary for study or a general overview.',
    action: 'Name the intended use and what matters most, or explicitly request a balanced overview of the whole source.',
    question: 'What will you use the summary for, and which information must not be lost?',
    example: 'For example: keep the decisions, reasons and unresolved questions for a meeting brief.', refines: ['output-format'], answerRole: 'goal' });
  const mixedSummary = summarizing && /\b(?:opinion|what\s+you\s+think|recommend|critique|evaluate|multiple\s+(?:sources|documents)|both\s+(?:articles|reports)|these\s+(?:articles|reports))\b/i.test(requestText);
  add({ id: 'summary-fidelity', profile: 'summarization', applies: mixedSummary,
    missing: !detail('summary-fidelity', /\b(?:separate|distinguish|attribute|label|source\s+claims|author['’]s\s+claims|do\s+not\s+add|don['’]t\s+add|no\s+new\s+claims|keep\s+(?:commentary|opinion)\s+separate)\b/i),
    title: 'Separate source claims from commentary',
    explanation: 'This request mixes summary with evaluation or combines sources. The reader could otherwise lose track of who made a claim or where sources disagree.',
    action: 'Ask for source claims, disagreements and added commentary to be labeled separately; do not present an interpretation as a fact from the source.',
    question: 'How should source claims, disagreements and added commentary be kept distinct?',
    example: 'For example: summarize each source first, then place comparison and recommendations in a separate section.' });

  const ideas = register('brainstorming', artifact(/^(?:brainstorm|suggest|give|provide|list|generate|create|offer)$/i, /\b(?:ideas?|ways?|approaches?|options?|activities|tests?)\b/i)
    || active(/^brainstorm$/i));
  add({ id: 'idea-directions', profile: 'brainstorming', applies: ideas,
    missing: !detail('idea-directions', /\b(?:different|varied|distinct|range|feasible|low.?cost|budget|constraints?|must|exclude|avoid|target|focus\s+on|prioriti[sz]e|under\s+\$?\d|\d+\s+(?:ideas|options|ways|approaches)|(?:three|five|ten)\s+(?:ideas|options|ways|approaches))\b/i),
    title: 'Give the ideas a useful direction',
    explanation: 'An open-ended idea request can produce many similar or impractical suggestions. A direction or constraint makes the range more useful.',
    action: 'Choose what the ideas should explore and any practical limits. You may ask for deliberately different directions before selecting one.',
    question: /\b(?:test|testing|evaluate)\b/i.test(requestText) ? 'Which behavior should the test ideas explore, and what practical limits matter?' : 'What range of ideas would be useful, and what constraints should they respect?',
    example: /\b(?:test|testing|evaluate)\b/i.test(requestText) ? 'For example: include distinct ways to test clarity, conflict detection and recovery using fictional prompts.' : 'For example: give a varied set of options that can be tried with the resources available.', refines: ['outcome-clarity', 'scope-bounds'] });
  const selectIdeas = ideas && /\b(?:pick|choose|select|rank|shortlist|recommend|best)\b/i.test(requestText);
  add({ id: 'idea-selection', profile: 'brainstorming', applies: selectIdeas,
    missing: !detail('idea-selection', /\b(?:criteria|prioriti[sz]e|rank\s+by|based\s+on|trade.?offs?|feasibility|cost|effort|novelty|usefulness|impact|time\s+required)\b/i),
    title: 'Say how the ideas should be shortlisted',
    explanation: 'Generating possibilities and choosing the best one are different tasks. A choice needs priorities rather than an unexplained winner.',
    action: 'Choose a few criteria or ask the recipient to compare tradeoffs before recommending an idea.',
    question: 'What should make one idea preferable to another?',
    example: 'For example: compare likely usefulness, effort and how easily each idea can be checked.', refines: ['success-criteria'], answerRole: 'goal' });

  const deciding = register('comparison', !ideas && (active(/^(?:compare|contrast|choose|select|recommend|rank)$/i)
    || active(/^answer$/i, /\b(?:which|what)\b.*\b(?:best|choose|prefer|recommend)\b/i)));
  add({ id: 'decision-criteria', profile: 'comparison', applies: deciding,
    missing: !detail('decision-criteria', /\b(?:prioriti[sz]e|more\s+important|most\s+important|rank\s+by|based\s+on|criteria|trade.?offs?|must|budget|under\s+\$?\d|at\s+most|weight|cost|compatibility|speed|accuracy|reliability|accessibility|battery|duration|salary|commute)\b/i),
    title: 'Name the priorities behind the recommendation',
    explanation: 'The most suitable choice depends on what matters in this situation. An unqualified “best” can hide those tradeoffs.',
    action: 'State priorities and non-negotiable limits, or ask for a comparison of tradeoffs before a recommendation.',
    question: 'Which criteria matter most, and what would rule an option out?',
    example: 'For example: prioritize compatibility and total cost; explain what is gained or lost with each option.', refines: ['success-criteria', 'outcome-clarity'], answerRole: 'goal' });
  const unnamedAlternatives = deciding && /\b(?:these|those|following)\s+(?:options|alternatives|offers|candidates)|\b(?:two|both)\s+(?:offers|proposals)|\bbetween\s+(?:the\s+)?options\b/i.test(requestText);
  add({ id: 'decision-alternatives', profile: 'comparison', applies: unnamedAlternatives,
    missing: !detail('decision-alternatives', /\b(?:option\s+[A-C1-3]|offer\s+[A-C1-3]|candidate\s+[A-C1-3]|alternative\s+[A-C1-3]|first\s+option|second\s+option)\b|\b(?:salary|price|cost|features|hours|location)\s*[:=]/i),
    title: 'Describe the options being compared',
    explanation: 'The request refers to particular alternatives, but their relevant details are not identifiable in the supplied wording.',
    action: 'Describe each option using comparable facts and mark missing values as unknown. Do not substitute imagined details.',
    question: 'What are the alternatives, and which comparable facts are known for each?',
    example: 'For example: give each option a label and list the same relevant facts under each one.', refines: ['missing-material'] });

  const planning = register('planning', active(/^(?:plan|schedule|organize|organise)$/i)
    || artifact(/^(?:create|draft|write|outline)$/i, /\b(?:plan|itinerary|schedule|roadmap|workshop|study\s+schedule)\b/i));
  add({ id: 'plan-resources', profile: 'planning', applies: planning,
    missing: !detail('plan-resources', /\b(?:budget|available|resources?|people|participants?|team\s+of|staff|equipment|materials?|deadline|by\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|\d+\s*(?:hours?|days?|weeks?|months?|minutes?|people|participants?|dollars?))\b|\$\s*\d/i),
    title: 'Ground the plan in available resources',
    explanation: 'A plan can look organized while depending on time, money or people that are not actually available.',
    action: 'Name the important time and resource limits, or ask for alternative plans under clearly labeled assumptions.',
    question: 'What time, budget, people or materials are available, and which limits are fixed?',
    example: 'For example: state a deadline and available time; ask for assumptions to be labeled if a resource is unknown.', refines: ['scope-bounds'] });
  const largePlan = planning && /\b(?:project|launch|rollout|implementation|research|campaign|roadmap|semester|multi.?step|business|event)\b/i.test(requestText);
  add({ id: 'plan-sequence', profile: 'planning', applies: largePlan,
    missing: !detail('plan-sequence', /\b(?:first\s+(?:step|milestone|deliverable)|milestones?|dependencies|phase|start\s+with|before|after|owners?|responsib|checkpoints?|review\s+points?|next\s+step)\b/i),
    title: 'Identify the first milestone and dependencies',
    explanation: 'A broad project plan needs a useful first deliverable and the decisions or inputs it depends on. A long task list alone does not establish that sequence.',
    action: 'Ask for phases, dependencies and review points. Make any proposed responsibility assignments explicit rather than assuming them.',
    question: 'What should the first milestone deliver, and what must happen before it?',
    example: 'For example: start with a small pilot, then review its results before planning the wider rollout.' });

  const translating = register('translation', active(/^translate$/i) || active(/^answer$/i, /\btranslation\b/i));
  add({ id: 'translation-target', profile: 'translation', applies: translating,
    missing: !detail('translation-target', /\b(?:into|to|target\s+(?:language|locale)\s*:)\s+(?:(?:formal|informal|Brazilian|European|Latin\s+American|Canadian|Simplified|Traditional|Modern\s+Standard)\s+)?(?:English|Spanish|French|German|Italian|Portuguese|Mandarin|Chinese|Arabic|Japanese|Korean|Russian|Hindi|Bengali|Urdu|Polish|Dutch|Swedish|Turkish|Vietnamese|Greek|Latin|Hebrew|Indonesian|Thai|Ukrainian|Welsh|Irish|Swahili|[a-z]{2}[-_][A-Z]{2})\b|\b(?:target\s+language|target\s+locale)\s*:\s*\S/i),
    title: 'Name the target language',
    explanation: 'A translation request needs a target language. A regional variety or register can also matter when the wording is for a particular audience.',
    action: 'Name the language and any relevant variety or level of formality. The local check cannot infer the intended language from the source text.',
    question: 'Which language or regional variety should the translation use?',
    example: 'For example: formal Canadian French, or neutral Spanish for a general audience.' });
  const structuredTranslation = translating && /\b(?:document|contract|instructions|poem|poetry|technical|medical|legal|website|interface|table|form|names|amounts|headings)\b/i.test(requestText);
  add({ id: 'translation-fidelity', profile: 'translation', applies: structuredTranslation,
    missing: !detail('translation-fidelity', /\b(?:preserve|keep|retain|unchanged|do\s+not\s+translate|don['’]t\s+translate|literal|natural|locali[sz]e|formatting|terminology|glossary)\b/i),
    title: 'State what the translation must preserve',
    explanation: 'For structured or specialized material, a natural translation can conflict with literal wording, terminology, names or layout requirements.',
    action: 'Specify the intended balance between natural wording and fidelity, including anything that must remain unchanged.',
    question: 'What terminology, names, numbers or formatting must stay intact?',
    example: 'For example: translate the prose naturally while preserving names, amounts, headings and supplied terminology.' });

  const learning = register('learning', active(/^(?:teach|learn|study|coach|tutor)$/i)
    || requests.some(request => Boolean(context.actionable) && /\b(?:help\s+(?:me|us)\s+(?:learn|study|understand)|teach\s+(?:me|us)|prepare\s+(?:me|us)\s+for\s+(?:an?\s+)?(?:exam|test))\b/i.test(request.mask ?? request.requestText ?? '')));
  add({ id: 'learning-starting-point', profile: 'learning', applies: learning,
    missing: !detail('learning-starting-point', /\b(?:beginner|novice|advanced|intermediate|grade\s+\d|\d+(?:st|nd|rd|th)[- ]grade|already\s+know|I\s+(?:know|understand|tried|attempted)|my\s+attempt|stuck\s+(?:at|on)|familiar\s+with|no\s+(?:prior\s+)?(?:knowledge|experience)|background)\b/i),
    title: 'Start from what you know or have tried',
    explanation: 'Useful learning help depends on the learner’s starting point. Repeating familiar material or skipping a missing prerequisite can both make an explanation less useful.',
    action: 'State your current level, an attempt or the specific point where you are stuck. You may ask for a brief diagnostic question first.',
    question: 'What do you already know or what have you tried, and where does it become unclear?',
    example: 'For example: I know the basic rule but cannot explain the second step; ask one diagnostic question first.', refines: ['audience-context'] });
  add({ id: 'learning-check', profile: 'learning', applies: learning,
    missing: !detail('learning-check', /\b(?:quiz|practice|exercise|check\s+(?:my|our)\s+(?:understanding|reasoning|work)|feedback\s+on\s+(?:my|our)|pause\s+for\s+(?:my|our)|one\s+(?:question|hint)\s+at\s+a\s+time|let\s+me\s+try|my\s+attempt|diagnostic\s+question)\b/i),
    title: 'Choose a way to check your understanding',
    explanation: 'Reading an explanation and being able to use the idea are different outcomes. The request does not say how understanding should be checked.',
    action: 'Ask for a small practice task, a check of your reasoning or one question at a time. Keep the amount-of-help boundary you chose.',
    question: 'How would you like to practise or check your understanding?',
    example: 'For example: give one small exercise, wait for my attempt, then comment on my reasoning.' });

  return { checks, findings, profiles };
}
