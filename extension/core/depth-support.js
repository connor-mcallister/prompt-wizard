import { explicitRequests, isMeaningfulClarification } from './refine.js';

const list = value => Array.isArray(value) ? value : [];
const trim = value => typeof value === 'string' ? value.trim() : '';
const test = (pattern, value) => new RegExp(pattern.source, pattern.flags.replaceAll('g', '').replaceAll('y', '')).test(value);
const instructionalHeading = /^\s*(?:Task|Context|Additional context|Desired outcome|Clarifications|Selected instructions|Help boundary|Output|Request|Instructions|Goal):/i;
const materialHeading = /^\s*(?:Text|Source|Passage|Article|Quoted material|Data|Code|Document|Input|Example|Material):/i;

function materialRanges(value) {
  const ranges = []; let offset = 0, start = null;
  for (const line of String(value ?? '').split('\n')) {
    if (instructionalHeading.test(line) && start !== null) { ranges.push([start, offset]); start = null; }
    if (materialHeading.test(line) && start === null) start = offset;
    offset += line.length + 1;
  }
  if (start !== null) ranges.push([start, offset]);
  return ranges;
}

/** Shared request, evidence and clarification handling; no model inference or I/O. */
export function buildDepthContext({ input = {}, segments = [], collect, evidence, analysis = {} } = {}) {
  const answers = list(input.answers).filter(answer => answer?.selected !== false);
  const meaningful = value => isMeaningfulClarification(value)
    && !/^(?:add|enter|type|insert|provide)\s+(?:your|the|some)\s+(?:answer|details?|context|goal|text|information)\b|^\[[^\]]*\]$|^<[^>]*>$/i.test(trim(value))
    && !/^(?:(?:some|any|a|an|the|more|good|best|better|reliable|useful|appropriate|quality|detailed|relevant|suitable|correct|nice|whatever|something|information|context|stuff|things?|data|sources?|approach|options?|method|format|plan|results?|outcome|ideas?|feedback|answer|help)\s*)+[.!?]*$/i.test(trim(value))
    && !/^whatever\b/i.test(trim(value));
  const rawFor = segment => segment.origin === 'prompt' ? String(input.prompt ?? '') : segment.origin === 'goal' ? String(input.goal ?? '')
    : segment.origin === 'answer' ? answers.find(answer => answer.questionId === segment.questionId)?.answer ?? '' : null;
  const isMaterial = segment => {
    const raw = rawFor(segment);
    return raw !== null && materialRanges(raw).some(([start, end]) => segment.start >= start && segment.start < end);
  };
  const meaningfulSegments = segments.filter(segment => !isMaterial(segment)
    && (segment.origin !== 'answer' || meaningful(answers.find(answer => answer.questionId === segment.questionId)?.answer)));
  const expressed = explicitRequests(input, meaningfulSegments);
  const mainRequests = expressed.filter(request => request.origin === 'prompt' && /^(?:Draft|Task)$/i.test(request.section));
  const requests = mainRequests.length ? mainRequests : expressed;
  const requestText = requests.map(request => request.requestText).join('\n');
  const allText = meaningfulSegments.filter(segment => segment.origin !== 'suggestion').map(segment => segment.mask).join('\n');
  const sourceText = [input.prompt, input.goal, ...(Array.isArray(input.context) ? input.context : [input.context]), ...answers.map(answer => answer.answer)].filter(value => typeof value === 'string').join('\n\n');
  const positive = pattern => {
    if (!pattern) return false;
    if (typeof collect === 'function') return collect(meaningfulSegments.filter(segment => segment.origin !== 'suggestion'), pattern, true, true).some(item => {
      const segment = meaningfulSegments.find(segment => segment.origin === item.origin && segment.section === item.section && segment.start === item.start && segment.text === item.text);
      const prefix = segment?.mask.slice(0, (item.matchStart ?? item.start) - item.start).split(/\b(?:but|however|instead)\b/i).at(-1) ?? '';
      return !/\b(?:do\s+not|don['’]t|never|avoid|without)\b[^.!?;\n]{0,120}\b(?:or|nor|and)\s+(?:\w+\s+){0,3}$/i.test(prefix);
    });
    return test(pattern, allText);
  };
  const delegated = value => /\b(?:suggest|propose|recommend|choose|ask\s+me|help\s+me\s+(?:choose|decide))\b/i.test(value)
    && !/\b(?:do\s+not|don['’]t|never|avoid)\s+(?:suggest|propose|recommend|choose|ask)\b/i.test(value);
  return {
    input, requests, requestText, allText, sourceText,
    actionable: requests.length > 0 && analysis.readiness?.status !== 'clarify',
    meaningful,
    isProfile: pattern => test(pattern, requestText),
    baseFinding: id => list(analysis.findings).find(finding => finding.id === id),
    hasDetail: (id, pattern, { allowDelegation = true } = {}) => {
      if (positive(pattern)) return true;
      const answer = answers.find(item => item.questionId === id);
      return Boolean(answer && meaningful(answer.answer) && (!/\b(?:not sure|don't know|do not know|unsure|no idea)\b/i.test(answer.answer) || allowDelegation && delegated(answer.answer)));
    },
    evidenceFor: pattern => {
      const chosen = pattern ? requests.filter(request => test(pattern, request.requestText)) : requests;
      return (chosen.length ? chosen : requests).slice(0, 2).map(segment => typeof evidence === 'function' ? evidence(segment) : { text: segment.text, origin: segment.origin, section: segment.section, start: segment.start, end: segment.end });
    },
  };
}
