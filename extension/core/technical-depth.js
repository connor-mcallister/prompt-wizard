/**
 * Task-specific preparation questions for technical work. These checks ask for
 * supplied facts and decisions; they do not inspect code, solve a defect, run
 * data analysis, test accessibility or authorize an action.
 */
import { buildDepthContext } from './depth-support.js';

export const TECHNICAL_DEPTH_VERSION = 'technical-depth-1.0';

export const TECHNICAL_DEPTH_RULES = Object.freeze({
  'debug-behavior': { profile: 'debugging', label: 'Expected and observed behavior', refs: ['HV-05', 'HV-11', 'HX-09', 'HX-12', 'NIST-C01'] },
  'debug-reproduction': { profile: 'debugging', label: 'A way to reproduce the problem', refs: ['HV-05', 'HV-11', 'HX-12', 'NIST-C01'] },
  'code-contract': { profile: 'coding', label: 'Inputs and the resulting output or change', refs: ['HV-02', 'HV-05', 'HV-11', 'HX-09'] },
  'code-verification': { profile: 'coding', label: 'Representative checks and edge cases', refs: ['HV-08', 'HX-02', 'NIST-C01'] },
  'data-question': { profile: 'data_analysis', label: 'The question the data should answer', refs: ['HV-02', 'HV-05', 'HX-10', 'NIST-C01'] },
  'data-definitions': { profile: 'data_analysis', label: 'Meaning, units and level of the records', refs: ['HV-05', 'HV-11', 'HX-12', 'NIST-C01'] },
  'data-quality': { profile: 'data_analysis', label: 'Handling missing or unusual data', refs: ['HV-08', 'HX-02', 'NIST-C01', 'NIST-G08'] },
  'design-user-flow': { profile: 'design', label: 'The main user task and screen flow', refs: ['HV-05', 'HV-10', 'HV-11', 'HX-04', 'HX-05'] },
  'design-access': { profile: 'design', label: 'Relevant accessibility and interaction needs', refs: ['HV-10', 'HX-04', 'HX-05', 'NN-07'] },
  'automation-scope': { profile: 'automation', label: 'Resource selection and completion', refs: ['HV-04', 'HV-05', 'HV-11', 'HX-16', 'NIST-C03'] },
});
export const TECHNICAL_RULE_REFS = Object.freeze(Object.fromEntries(Object.entries(TECHNICAL_DEPTH_RULES).map(([id, rule]) => [id, Object.freeze([...rule.refs])])));
export const TECHNICAL_RULE_LABELS = Object.freeze(Object.fromEntries(Object.entries(TECHNICAL_DEPTH_RULES).map(([id, rule]) => [id, rule.label])));

const list = value => Array.isArray(value) ? value : [];
const str = value => typeof value === 'string' ? value : '';
const promptArtifact = object => /^(?:(?:a|an|the|one|my|our|new|better|draft|reusable)\s+)*prompt\b(?!\s+(?:parser|validator|builder|editor|input|field|handler|component|app|extension|plugin|library|manager|tool|wizard)\b)/i.test(object.trim());
const profileLabels = { debugging: 'Debugging', coding: 'Writing or changing code', data_analysis: 'Data analysis', design: 'Interface design', automation: 'Automation' };
const profileMatch = {
  debugging: request => /^(?:debug|troubleshoot|diagnose|fix|repair|investigate|locate|find|identify)$/i.test(str(request.verb))
    && /\b(?:code|function|script|program|software|app|api|bug|defect|exception|stack\s*trace|test\s+failure|wrong\s+(?:total|result))\b/i.test(str(request.object)),
  coding: request => /^(?:write|create|build|implement|refactor|change|extend|develop|generate)$/i.test(str(request.verb))
    && /\b(?:code|function|script|program|api|app|application|extension|software|parser|component|class|method|plugin)\b/i.test(str(request.object)),
  data_analysis: request => /^(?:analy[sz]e|visuali[sz]e|chart|explore|clean|compare|investigate|examine)$/i.test(str(request.verb))
    && /\b(?:data|dataset|spreadsheet|csv|survey\s+(?:results|responses)|sales\s+(?:records|figures)|table\s+of|statistics)\b/i.test(str(request.object)),
  design: request => /^(?:design|mockup|prototype|sketch|create|build)$/i.test(str(request.verb))
    && /\b(?:website|web\s*page|interface|dashboard|ui|landing\s*page|screen|user\s+flow|wireframe|app\s+layout)\b/i.test(str(request.object)),
  automation: request => /^(?:automate|run|execute|rename|move|copy|delete|remove|upload|download|schedule|send|submit|book)$/i.test(str(request.verb))
    && /\b(?:files?|folders?|records?|rows?|browser|website|web\s*page|forms?|emails?|messages?|workflow|script|tasks?|appointments?|reports?)\b/i.test(str(request.object)),
};

/** The root's shared context owns task/quote masking and answer validation. */
export function evaluateTechnicalDepth({ input, segments, collect, context, evidence, analysis } = {}) {
  context ??= buildDepthContext({ input, segments, collect, evidence, analysis });
  if (!context || typeof context.hasDetail !== 'function') throw new Error('Technical depth requires scoped depth context');
  const requests = list(context.requests).filter(request => !promptArtifact(str(request.object)));
  const active = Object.fromEntries(Object.entries(profileMatch).map(([profile, matches]) => [profile, context.actionable ? requests.filter(matches) : []]));
  const checks = [], findings = [];
  // Synthetic observation keys require the actual dimension cue. For compound
  // questions, a substantive but unrelated answer must not satisfy a part just
  // because it was typed into that question's field.
  const observe = (id, pattern) => context.hasDetail(`observed:${id}`, pattern);
  const delegated = (id, pattern) => context.hasDetail(`delegated:${id}`, pattern);
  const knownValue = value => {
    if (/\b(?:unknown|not\s+sure|unsure|don['’]t\s+know|do\s+not\s+know|no\s+idea|your\s+(?:answer|input|output|value)|to\s+be\s+(?:determined|filled))\b/i.test(value)
      || /^(?:expected|actual|correct|normal|intended|desired)\s+(?:behavior|behaviour|result|output|total)$/i.test(value.trim())) return false;
    if (/^[\[{]/.test(value.trim())) {
      try { JSON.parse(value); return true; } catch { /* A form placeholder is not literal input data. */ }
    }
    return context.meaningful(value);
  };
  const labeledFact = name => {
    const pattern = new RegExp(`(?:^|[\\n.;])\\s*(?:${name})(?:\\s+(?:result|output|behavior|behaviour))?\\s*[:=]\\s*([^\\n.;]+)`, 'gi');
    return [...str(context.sourceText).matchAll(pattern)].some(match => knownValue(match[1]));
  };
  const examples = profile => active[profile].slice(0, 2).map(request => typeof evidence === 'function' ? evidence(request) : {
    text: request.text, section: request.section, start: request.start, end: request.end, origin: request.origin,
    ...(request.questionId ? { questionId: request.questionId } : {}),
  });
  const add = (id, satisfied, title, explanation, action, question, example, { refines = [], priority = 3 } = {}) => {
    const rule = TECHNICAL_DEPTH_RULES[id], enabled = active[rule.profile].length > 0;
    checks.push({ id, label: rule.label, profile: rule.profile, status: !enabled ? 'not_assessed' : satisfied ? 'no_cue_found' : 'review',
      method: `Task-specific ${profileLabels[rule.profile].toLowerCase()} preparation check. It asks for the stated dimension; it does not verify an eventual result.` });
    if (!enabled || satisfied) return;
    findings.push({ id, ruleId: id, profile: rule.profile, title, explanation, action, status: 'review', priority,
      refs: [...rule.refs], evidence: examples(rule.profile), refines,
      basis: 'local_rule', effectStatus: 'not_tested', target: 'prompt_review',
      clarification: { id, prompt: question, example, answerRole: 'context', optional: true, requiredForReadiness: false } });
  };

  const expected = observe('debug-expected', /\b(?:should|supposed\s+to|expect(?:ed)\s+(?:it|the\s+(?:code|function))\s+to)\s+(?:return|produce|show|display|calculate|save|send|become|yield|equal)\b[^.!?;\n]{2,}|\bexpected\s+(?:total\s+)?\d/i)
    || labeledFact('expected');
  const observed = observe('debug-observed', /\binstead\b|\breturns?\b|\bthrows?\b|\bcrash(?:es|ed)?\b|\berror\s+(?:message|text)\b|\bwrong\s+(?:total|result|output)\b|\bfails?\s+(?:when|with|on)\b/i)
    || labeledFact('actual|observed');
  const debugPlan = delegated('debug-behavior', /\b(?:ask|help\s+me\s+(?:determine|define|compare))\b[^.!?;\n]{0,80}\bexpected\b[^.!?;\n]{0,60}\b(?:actual|observed|behavior|behaviour|result)\b/i);
  add('debug-behavior', expected && observed || debugPlan, 'Compare what should happen with what happens',
    'Debugging needs a concrete mismatch. The request does not yet state both the expected result and the observed behavior.',
    'State what should happen and what actually happens, including the exact error or unexpected value. If that is unclear, ask the recipient to help establish the comparison first.',
    'What result did you expect, and what did the code actually return or do?',
    'For example: expected total 6; actual total is not a number. Use your own observed values.', { refines: ['outcome-clarity'] });

  const reproduction = observe('debug-reproduction', /\b(?:reproduce|trigger)\b[^.!?;\n]{0,35}\b(?:by|when|with)\b[^.!?;\n]{4,}|\bwhen\s+(?:I|we|the|an?|my)\b[^.!?;\n]{8,}|\b(?:fails?|happens?|occurs?)\s+(?:on|with|after)\b[^.!?;\n]{5,}/i)
    || labeledFact('input|example\\s+input|test\\s+case');
  const reproducePlan = delegated('debug-reproduction', /\b(?:propose|create|suggest|ask\s+(?:me\s+)?for)\b[^.!?;\n]{0,55}\b(?:minimal|small|reproducible)\b[^.!?;\n]{0,30}\b(?:example|reproduction|test\s+case)\b/i);
  add('debug-reproduction', reproduction || reproducePlan, 'Give a small case that shows the failure',
    'The recipient needs a repeatable trigger, rather than only the statement that the code is wrong.',
    'Provide one small input and the steps that produce the mismatch. Keep the requested hints or diagnosis boundary; a reproducing case does not authorize a full solution.',
    'What small input or sequence of steps reliably produces the problem?',
    'For example: run the function with a three-item list; say which result you see. Use a case you have actually tried.');

  const inputContract = observe('code-input', /\b(?:inputs?|parameters?|arguments?|payload|accepts?|takes?|receives?)\b[^.!?;\n]{2,}|\S\s*(?:=>|->|→)\s*\S/i);
  const outputContract = observe('code-output', /\b(?:returns?|produces?|outputs?|updates?|saves?|creates?)\b[^.!?;\n]{2,}|\S\s*(?:=>|->|→)\s*\S/i);
  const contractPlan = delegated('code-contract', /\b(?:propose|define|suggest|agree|ask)\b[^.!?;\n]{0,50}\b(?:interface|input[^.!?;\n]{0,30}output|contract)\b[^.!?;\n]{0,45}\b(?:first|before|review|confirm)\b/i);
  add('code-contract', inputContract && outputContract || contractPlan, 'Specify what the code takes in and produces',
    'A language or feature name does not establish the input/output contract. The result could otherwise make assumptions about arguments, return values or side effects.',
    'Name representative inputs and the expected output or state change. Include one simple example, or ask for a proposed interface to approve before implementation.',
    'What inputs should the code accept, and what output or change should each produce?',
    'For example: a list of invoice amounts → a subtotal, without changing the original list.', { refines: ['subject-clarity'] });

  const verification = observe('code-verification', /\b(?:unit|integration|regression|acceptance)\s+tests?\b|\b(?:test|check|verify)(?:s|ing)?\b[^.!?;\n]{0,65}\b(?:edge|empty|invalid|boundary|expected|success|failure|normal)\b|\b(?:empty|invalid|boundary|edge)\s+(?:inputs?|cases?|values?)\b/i);
  const verificationPlan = delegated('code-verification', /\b(?:propose|suggest|create|include|write)\b[^.!?;\n]{0,45}\btests?\b[^.!?;\n]{0,60}\b(?:review|approve|before|first|edge|ordinary|normal)\b/i);
  add('code-verification', verification || verificationPlan, 'Ask how the implementation will be checked',
    'The request does not state a check that would distinguish a correct implementation from one that only looks plausible.',
    'Add one ordinary input and one relevant edge case, or request proposed tests for your review before accepting the implementation.',
    'Which ordinary case and edge case should be checked, or should the recipient propose those tests first?',
    'For example: a normal input and an empty input, with the expected behavior of each.');

  const analysisQuestion = observe('data-question', /\b(?:to|whether|how|why)\s+(?:determine|estimate|compare|test|identify|understand|explain|measure|forecast|predict|find)\b|\b(?:question|hypothesis|decision|outcome\s+of\s+interest)\s*[:=]|\b(?:compare|estimate|measure|forecast|predict)\b[^.!?;\n]{3,}\b(?:between|by|across|over|versus|vs\.?|monthly|weekly|annual|rate|revenue|conversion|sales|cost)\b/i);
  const questionPlan = delegated('data-question', /\b(?:suggest|propose|choose|ask)\b[^.!?;\n]{0,60}\b(?:analysis\s+questions?|hypotheses|research\s+questions?)\b[^.!?;\n]{0,45}\b(?:first|before|review|confirm)\b/i);
  add('data-question', analysisQuestion || questionPlan, 'Name the question the analysis should answer',
    'A request to analyze data can lead to unrelated summaries or charts unless the intended question or decision is stated.',
    'Name the comparison, trend or decision you care about. If you are exploring, ask for a few candidate analysis questions to choose from before calculating.',
    'What question or decision should this analysis address?',
    'For example: compare monthly conversion rates between two groups, rather than summarize every column.', { refines: ['outcome-clarity'] });

  const definitions = observe('data-meaning', /\b(?:columns?|fields?|variables?)\s*(?:are|mean|represent|contain|:|=)|\b(?:data\s+dictionary|schema|column\s+definitions?)\b/i);
  const unitsOrGrain = observe('data-units', /\b(?:one|each)\s+(?:row|record|entry)\s+(?:per|represents?|is)\b|\b(?:units?\s*[:=]|USD|EUR|dollars?|percent(?:age)?|cm|kg|hours?|daily|weekly|monthly|quarterly|annual)\b/i);
  const definitionPlan = delegated('data-definitions', /\b(?:ask|confirm|clarify|check)\b[^.!?;\n]{0,70}\b(?:column\s+meanings?|units?|row\s+meaning|data\s+dictionary)\b[^.!?;\n]{0,45}\b(?:first|before|unknown|missing)\b/i);
  add('data-definitions', definitions && unitsOrGrain || definitionPlan, 'Explain what the records and measurements mean',
    'Column names alone may not establish their meaning, units or the level of one record. Those choices can change a comparison or aggregation.',
    'Define the important columns and state the units, time period and what one row represents. Mark unknown definitions for clarification instead of inventing them.',
    'What do the relevant columns mean, what are their units, and what does one row represent?',
    'For example: one row per order; amount is in USD; dates use the order date.');

  const quality = observe('data-quality', /\b(?:missing|null|blank|duplicate|outlier|invalid)\b[^.!?;\n]{0,70}\b(?:flag|report|keep|exclude|remove|drop|impute|inspect|treat|handle|review|do\s+not)\b|\b(?:flag|report|keep|exclude|remove|drop|impute|inspect|handle|review)\b[^.!?;\n]{0,70}\b(?:missing|null|blank|duplicate|outlier|invalid)\b/i);
  add('data-quality', quality, 'Choose how uncertain or unusual records should be handled',
    'The request leaves missing values, duplicates or unusual observations unspecified. Silent cleaning can change the findings.',
    'Request a quality report first and state which changes need your approval. Specify any exclusions, or ask the recipient to propose a policy rather than silently cleaning.',
    'How should missing values, duplicates and unusual records be reported or handled?',
    'For example: report counts first; keep original records; propose exclusions for review.');

  const designTask = observe('design-user-task', /\b(?:users?|visitors?|customers?|readers?|staff|students?|teachers?|nurses?|admins?)\b[^.!?;\n]{0,65}\b(?:need|want|must|can|will|to)\b[^.!?;\n]{3,}|\b(?:primary|main|key)\s+(?:user\s+)?(?:task|action|flow|journey)\s*(?:is|:|=)|\b(?:from|start\s+at)\b[^.!?;\n]{0,45}\b(?:to|through)\b[^.!?;\n]{0,35}\b(?:screen|confirmation|checkout|completion)\b/i);
  const designPlan = delegated('design-user-flow', /\b(?:ask|propose|suggest|define)\b[^.!?;\n]{0,55}\b(?:user\s+(?:task|flow|journey)|primary\s+action)\b[^.!?;\n]{0,45}\b(?:first|before|review|confirm)\b/i);
  add('design-user-flow', designTask || designPlan, 'Design around a concrete user action',
    'The requested interface needs a main task or flow, not only a visual style. Otherwise the layout can prioritize the wrong action.',
    'Say who uses the interface, what they need to accomplish, and the starting and finishing states. You can ask for a proposed user flow before a mockup.',
    'What is the main action a user should complete, from starting point to completion?',
    'For example: a student finds an available appointment, chooses one and sees confirmation.', { refines: ['audience-context'] });

  const access = observe('design-access', /\b(?:keyboard|screen\s*reader|accessible\s+labels?|focus\s+(?:order|visibility|visible)|color\s+contrast|colour\s+contrast|WCAG|reduced\s+motion|touch\s+targets?|responsive|mobile\s+(?:layout|screen|device)|small\s+screens?)\b/i);
  const accessPlan = delegated('design-access', /\b(?:propose|suggest|include|check|ask)\b[^.!?;\n]{0,55}\b(?:accessibility|interaction\s+requirements)\b[^.!?;\n]{0,50}\b(?:first|before|review|checklist|requirements)\b/i);
  add('design-access', access || accessPlan, 'Include relevant access and interaction needs',
    'The interface request does not state how people should navigate or use it across relevant devices and access needs.',
    'Name the relevant keyboard, labeling, contrast or responsive behavior, or ask for an accessibility checklist to review. A prompt requirement is not a conformance test.',
    'Which device and accessibility needs should the design account for?',
    'For example: a small-screen layout, labeled controls and a visible keyboard focus order.', { priority: 4 });

  const selection = observe('automation-selection', /\b(?:only|matching|filter|select)\b[^.!?;\n]{0,65}\b(?:files?|folders?|records?|rows?|pages?|forms?|messages?|pattern|extension|older|newer|date|name|status)\b|\b(?:files?|records?|rows?|pages?)\b[^.!?;\n]{0,60}\b(?:named|matching|with\s+(?:the\s+)?(?:extension|status)|in\s+the\s+folder)\b/i);
  const completion = observe('automation-completion', /\b(?:done|complete|success|successful|finished)\s+(?:means|when|if|:|=)|\b(?:report|return|produce|show)\b[^.!?;\n]{0,60}\b(?:log|summary|counts?|changed|skipped|failures|errors)\b/i);
  const scopePlan = delegated('automation-scope', /\b(?:ask|propose|confirm|define)\b[^.!?;\n]{0,70}\b(?:file\s+pattern|resource\s+selection|completion\s+(?:rule|criteria)|scope)\b[^.!?;\n]{0,45}\b(?:first|before|review|confirm)\b/i);
  add('automation-scope', selection && completion || scopePlan, 'Define which items to act on and how to report completion',
    'Automation needs a precise selection rule and a visible completion result. Broad wording can affect the wrong items or make partial failures hard to notice.',
    'Name the allowed folder, record set or page scope and the selection criteria. Ask for a result log with changed, skipped and failed items; keep any separate confirmation boundary.',
    'Which exact items should be included or excluded, and what should the tool report when finished?',
    'For example: only CSV files in a named folder; report changed, skipped and failed files.', { refines: ['scope-bounds'] });

  const profiles = Object.entries(active).filter(([, matches]) => matches.length).map(([id]) => ({ id, label: profileLabels[id], ruleIds: Object.keys(TECHNICAL_DEPTH_RULES).filter(ruleId => TECHNICAL_DEPTH_RULES[ruleId].profile === id) }));
  return { version: TECHNICAL_DEPTH_VERSION, checks, findings, profiles };
}
