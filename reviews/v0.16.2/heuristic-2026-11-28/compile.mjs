// Reproduces reviewer-overlap counts after the independent reviews are complete.
// Does not edit application code or infer agreement from keyword similarity.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const folder = fileURLToPath(new URL('./', import.meta.url));
const root = path.resolve(folder, '../../..');
const read = async name => JSON.parse(await fs.readFile(path.join(folder, name), 'utf8'));
const baseline = await read('baseline.json');
const source = JSON.parse(await fs.readFile(path.join(root, 'extension/data/reference.json'), 'utf8'));
const criteria = new Set(source.criteria.map(item => item.id));
for (const name of ['01_USER_BENEFIT_AND_EVALUATION.md', '02_EXPLANATIONS_AND_USER_CONTROL.md', '03_PRIVACY_AND_INCLUSIVE_REVIEW.md', '04_STAKEHOLDER_VALUES_AND_DECISIONS.md']) {
  const text = await fs.readFile(path.join(root, 'codex/librarian-reference', name), 'utf8');
  for (const match of text.matchAll(/\b(?:EXPL|EVAL|PRIV|INCL|VALUE)-\d{2}\b/g)) criteria.add(match[0]);
}
for (const file of baseline.files) {
  const hash = createHash('sha256').update(await fs.readFile(path.join(root, file.file))).digest('hex');
  if (hash !== file.sha256) throw new Error(`The inspected application changed: ${file.file}`);
}
const reviews = await Promise.all(['a', 'b', 'c'].map(id => read(`reviewer-${id}.json`)));
const raw = new Map(), reviewerCounts = {};
for (const review of reviews) {
  if (!['A', 'B', 'C'].includes(review.reviewerId) || reviewerCounts[review.reviewerId] !== undefined) throw new Error('Invalid or duplicate reviewer identity');
  if (review.build !== baseline.build || review.commit !== baseline.commit) throw new Error('Reviewer inspected another version');
  const scenarios = new Set(review.scenarios.map(item => item.id));
  if (scenarios.size !== 10 || [...Array(10)].some((_, index) => !scenarios.has(index + 1))) throw new Error(`Incomplete scenario coverage: ${review.reviewerId}`);
  if (!Array.isArray(review.findings)) throw new Error('Missing findings array');
  reviewerCounts[review.reviewerId] = review.findings.length;
  for (const finding of review.findings) {
    if (raw.has(finding.id) || !finding.id.startsWith(`${review.reviewerId}-`)) throw new Error('Invalid or duplicate finding ID');
    if (!Number.isInteger(finding.severity) || finding.severity < 1 || finding.severity > 4) throw new Error(`Invalid severity: ${finding.id}`);
    if (!Array.isArray(finding.criteria) || !finding.criteria.length || finding.criteria.some(id => !criteria.has(id))) throw new Error(`Unknown or missing rubric ID: ${finding.id}`);
    if (!finding.recommendation?.trim() || !finding.observation?.trim() || !finding.acceptance?.trim() || !finding.evidence?.length) throw new Error(`Incomplete finding: ${finding.id}`);
    for (const evidence of finding.evidence) {
      const target = path.resolve(root, evidence.file), relative = path.relative(root, target);
      if (path.isAbsolute(relative) || relative.startsWith('..')) throw new Error(`Evidence outside project: ${finding.id}`);
      const lines = (await fs.readFile(target, 'utf8')).split(/\r?\n/);
      if (!Number.isInteger(evidence.line) || evidence.line < 1 || evidence.line > lines.length) throw new Error(`Invalid evidence line: ${finding.id}`);
    }
    raw.set(finding.id, { reviewerId: review.reviewerId, finding });
  }
}
const mapping = await read('recommendation-map.json');
const assigned = new Set(), recommendations = [];
for (const item of mapping.recommendations) {
  if (!item.id || !item.title?.trim() || !item.recommendation?.trim() || !item.mergeRationale?.trim() || !item.findingIds?.length) throw new Error('Incomplete recommendation mapping');
  const matches = item.findingIds.map(id => {
    if (!raw.has(id) || assigned.has(id)) throw new Error(`Unknown or multiply assigned finding: ${id}`);
    assigned.add(id); return raw.get(id);
  });
  const reviewers = [...new Set(matches.map(item => item.reviewerId))].sort();
  const severities = matches.map(item => ({ reviewer: item.reviewerId, findingId: item.finding.id, severity: item.finding.severity }));
  recommendations.push({ ...item, reviewers, count: reviewers.length, agreement: `${reviewers.length}/3`,
    severityMax: Math.max(...severities.map(item => item.severity)), severities,
    criteria: [...new Set(matches.flatMap(item => item.finding.criteria))].sort() });
}
for (const item of mapping.exclusions ?? []) {
  if (!raw.has(item.findingId) || assigned.has(item.findingId) || !item.reason?.trim()) throw new Error('Invalid exclusion');
  assigned.add(item.findingId);
}
if (assigned.size !== raw.size) throw new Error(`Unmapped findings: ${[...raw.keys()].filter(id => !assigned.has(id)).join(', ')}`);
if (new Set(recommendations.map(item => item.id)).size !== recommendations.length) throw new Error('Duplicate recommendation IDs');
const result = {
  build: baseline.build, commit: baseline.commit, referenceSnapshot: baseline.snapshot,
  method: 'Three independent AI source/semantic heuristic inspections, followed by conservative coordinator matching.',
  reviewerCounts, rawFindingCount: raw.size, recommendationCount: recommendations.length,
  agreementGroups: Object.fromEntries([3, 2, 1].map(count => [`${count}/3`, recommendations.filter(item => item.count === count).map(item => item.id)])),
  recommendations, exclusions: mapping.exclusions ?? [],
  limits: ['Not three human reviewers or a participant study.', 'Overlap is not severity, probability or user frequency.',
    'Coordinator verification contributes no reviewer votes.', 'Installed browser, real model and provider behavior remain unobserved.',
    'No fixes implemented; inspected application hashes remain unchanged.'],
  frozenExtensionFilesVerified: baseline.files.length,
};
await fs.writeFile(path.join(folder, 'compiled.json'), JSON.stringify(result, null, 2) + '\n');
process.stdout.write(JSON.stringify({ reviewerCounts, rawFindings: raw.size, recommendations: recommendations.length,
  groups: Object.fromEntries(Object.entries(result.agreementGroups).map(([key, value]) => [key, value.length])),
  excluded: result.exclusions.length, frozenExtensionFilesVerified: baseline.files.length }, null, 2) + '\n');
