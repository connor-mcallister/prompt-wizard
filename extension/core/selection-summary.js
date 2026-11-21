import { describePromptDetails } from './prompt-builder.js';

const names = { goal: 'Goal', context: 'Background', audience: 'Audience', format: 'Answer format', constraints: 'Limits', success: 'Success check', evidence: 'Evidence' };
const nonblank = value => typeof value === 'string' && Boolean(value.trim());

/** Describe actual composition inputs, not a predicted improvement. */
export function describeNextAdditions(state = {}, suggestions = []) {
  const details = describePromptDetails(state);
  const extras = suggestions.filter(item => item?.selected !== false && nonblank(item?.text) && !String(item.id ?? '').startsWith('builder-'));
  const labels = details.included.map(item => names[item.id] ?? item.label);
  if (extras.length) labels.push(`${extras.length} extra instruction${extras.length === 1 ? '' : 's'}`);
  const included = labels.length ? `For the next preview: ${labels.join(', ')}.` : '';
  const incomplete = details.incomplete.length ? `${details.incomplete.length} detail${details.incomplete.length === 1 ? ' needs text before it' : 's need text before they'} can be included.` : '';
  return { text: [included, incomplete].filter(Boolean).join(' '), includedCount: details.count + extras.length, incompleteCount: details.incomplete.length };
}

/** The build record is historical after edits or source changes. Never certify current text. */
export function describeBuiltAdditions(candidate, { stale = false } = {}) {
  const record = candidate?.record?.inputRecord;
  if (!record) return '';
  const labels = [];
  if (nonblank(record.goal)) labels.push(names.goal);
  if ((Array.isArray(record.context) ? record.context : [record.context]).some(nonblank)) labels.push(names.context);
  let extras = 0;
  for (const item of record.suggestions ?? []) {
    if (!nonblank(item?.text)) continue;
    const name = names[String(item.id ?? '').replace(/^builder-/, '')];
    if (String(item.id ?? '').startsWith('builder-') && name) labels.push(name); else extras++;
  }
  if (extras) labels.push(`${extras} extra instruction${extras === 1 ? '' : 's'}`);
  if (!labels.length) return '';
  const suffix = stale ? ' Your inputs changed; rebuild to use the new choices.'
    : candidate.text !== candidate.record.text ? ' You edited this preview; check its current wording.' : '';
  return `Optional inputs used for this build: ${[...new Set(labels)].join(', ')}.${suffix}`;
}
