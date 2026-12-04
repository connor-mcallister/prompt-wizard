/**
 * Plain-language views of the records the local reviewer actually produced.
 * These functions present evidence; they never change a score, infer a finding,
 * call a service or replace the source record with a generated explanation.
 */
const list = value => Array.isArray(value) ? value : [];
const present = value => value !== undefined && value !== null && value !== '';
const number = value => Number.isFinite(value) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value) : 'Not available';
const fact = (label, value) => ({ label, value: present(value) ? String(value) : 'Not specified' });
const section = (title, value = {}) => ({ title, paragraphs: [], facts: [], items: [], sections: [], ...value });
const metricNames = {
  coding: 'coding', design: 'website and interface design', browser: 'browser tasks',
  data_analysis: 'data analysis', research: 'research', reasoning: 'reasoning', long_agentic: 'long, multi-step tasks',
};
const sourceRoles = {
  'livebench-2026-10-25': {
    role: 'Published benchmark results',
    use: 'Supplies the task-category results used for the numerical comparison when a relevant category is available.',
    limit: 'These are results from the supplied October 25, 2026 release, not a new test of your prompt. They do not verify the model available in your chat account.',
  },
  'arena-2026-11-11': {
    role: 'Published comparison results, kept separate',
    use: 'Provides another set of published results that you can inspect alongside the main benchmark.',
    limit: 'The three Arena views reuse one publisher’s observations. Model settings and testing setups are not verified as equivalent, so these values are not added to the main score or treated as proof of agreement or disagreement.',
  },
  'artificial-analysis-method': {
    role: 'Method and data-collection guidance',
    use: 'Explains what the publisher measures and how the group could obtain comparable data later.',
    limit: 'No model scores, costs or response speeds from this source were collected in this reference package. It adds no numerical weight.',
  },
  'horvitz-1999': {
    role: 'Guidelines for useful, controllable assistance',
    use: 'Helps the Librarian decide when to clarify an uncertain goal, offer help, or leave control with you.',
    limit: 'The project adapts these principles into checks. Having a guideline does not establish that a model or product has passed or failed it.',
  },
  'hax-2019': {
    role: 'Guidelines for interaction with AI',
    use: 'Helps explain relevant limits, correction, feedback and the timing of assistance.',
    limit: 'These are adapted project checks, not current product ratings or evidence that an individual prompt change improves the response.',
  },
  'nielsen-1994': {
    role: 'Usability guidelines',
    use: 'Helps the project inspect whether the wizard is understandable, manageable and easy to leave or undo.',
    limit: 'The guidelines do not measure model ability. The group still needs to observe and evaluate the actual interface.',
  },
  'nist-2023-2024': {
    role: 'Risk-management framework',
    use: 'Provides questions about context, responsibility, uncertainty and possible risks of the workflow.',
    limit: 'The framework does not supply numerical model ratings. A source-linked caution is not proof that a current model is unsafe or that a prompt can change a provider’s policies.',
  },
  'trustllm-2024': {
    role: 'Historical study and assessment methods',
    use: 'Provides methods and historical context for examining model behavior.',
    limit: 'No current model scores or new group tests are imported here. Historical methods cannot establish the behavior of a current consumer product.',
  },
  'fmti-2025-12': {
    role: 'Historical assessment of developer disclosures',
    use: 'Records whether the assessed developers disclosed information under the December 2025 study’s criteria.',
    limit: 'This concerns developer disclosures in December 2025, not current model safety, privacy or performance. An unlisted developer is unassessed; a published zero means that disclosure criterion was not met in that assessment.',
  },
};

export function displayDate(value) {
  if (!present(value)) return 'Date not reported';
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(text)) {
    const date = new Date(`${text.slice(0, 10)}T00:00:00Z`);
    if (Number.isFinite(date.valueOf())) return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
  }
  if (/^\d{4}-\d{2}$/.test(text)) {
    const date = new Date(`${text}-01T00:00:00Z`);
    if (Number.isFinite(date.valueOf())) return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
  }
  return text;
}

export function evidenceDescription(value) {
  return ({
    published_result: 'Published result', framework_criterion: 'Framework guideline',
    disclosure_criterion: 'Developer-disclosure criterion', historical_method: 'Historical study or method',
    historical_disclosure_assessment: 'Historical developer-disclosure assessment',
    not_collected: 'Information has not been collected', not_assessed: 'Not assessed',
    not_tested: 'Not tested', unknown: 'Not known', not_disclosed: 'Not disclosed',
    not_applicable: 'Not applicable', unreviewed_draft: 'Draft awaiting human review',
    project_observation: 'Project observation', proposed_guidance: 'Proposed guidance',
    no_conflict_found: 'No conflict found by these rules', no_cue_found: 'No matching wording found by these rules',
    needs_attention: 'Needs your decision', review: 'Worth checking', approved: 'Reviewed and approved',
  })[value] ?? (/^[A-Z]/.test(String(value ?? '')) ? String(value) : 'Not assessed');
}

export function configurationFacts(value) {
  const config = value && typeof value === 'object' ? value : {};
  const facts = [];
  if (present(config.effort)) facts.push(fact('Recorded effort setting', ({ max: 'Maximum', high: 'High', medium: 'Medium', low: 'Low', minimal: 'Minimal', none: 'No extra reasoning effort', test: 'Test setting', unknown: 'Not known' })[config.effort] ?? config.effort));
  if (present(config.version)) facts.push(fact('Version detail', /^(?:not listed|unknown)$/i.test(config.version) ? 'Not reported by this source' : config.version));
  if (present(config.tools)) facts.push(fact('Testing setup', /benchmark harness; consumer mapping unverified/i.test(config.tools) ? 'Publisher’s benchmark setup; availability and settings in a consumer chat are unverified' : config.tools));
  if (present(config.harness)) facts.push(fact('Testing setup match', config.harness === 'unverified' ? 'Not verified as the same setup' : config.harness));
  if (!facts.length) facts.push(fact('Recorded settings', 'Not specified'));
  return facts;
}

function sourceFor(id, snapshot, audit) {
  return [...list(audit?.sources), ...list(snapshot?.sources)].find(source => source.id === id);
}
function modelFor(id, snapshot) { return list(snapshot?.models).find(model => model.id === id); }
function nameFor(id, snapshot) { return modelFor(id, snapshot)?.name ?? 'Unnamed reference model'; }
function metricName(id) { return metricNames[id] ?? 'the selected task category'; }
function friendlyLocator(value) {
  if (!value) return null;
  return [value.file, value.sheet ? `sheet “${value.sheet}”` : null, value.range ? `cells ${value.range}` : null].filter(Boolean).join(' · ');
}
function locatorSection(value) {
  const locator = friendlyLocator(value);
  return locator ? section('Where to find this record', { locator: { ...value } }) : null;
}
function helpName(value) {
  return ({ diagnosis_only: 'Feedback only; do not complete the task', hints_only: 'Hints while you work it out', full_solution: 'Allow a complete answer', unspecified: 'Keep the supplied wording; no new help level chosen' })[value] ?? 'No help level recorded';
}
function ordinaryLimit(text) {
  if (/notes\.json says suites are equally weighted[\s\S]*categories\.json/i.test(String(text ?? ''))) {
    return 'Publisher notes describe equal suite weights, while the recorded overall leaderboard uses different weights. This review uses one relevant task category with weight 1.';
  }
  return String(text ?? '')
    .replace(/\bweighted profile\b/gi, 'comparison method')
    .replace(/\bbenchmark proxy\b/gi, 'benchmark used as a rough guide')
    .replace(/\bnumerical blend(?:ing)?\b/gi, 'combined score')
    .replace(/\bcategory proxy\b/gi, 'task-category guide')
    .replace(/\bAPI call identifiers\b/gi, 'identifiers that can be used to call a service');
}
function missingReason(text) {
  if (/Duplicate or ambiguous/i.test(text ?? '')) return 'More than one matching result was recorded, so the comparison could not safely choose one.';
  if (/Value, evidence status or configuration/i.test(text ?? '')) return 'The value, source type or recorded settings did not meet the same comparison requirements used for the other models.';
  if (/No matching exact-model category result/i.test(text ?? '')) return 'No result matches this model, recorded settings, task category and reference release.';
  return ordinaryLimit(text);
}

/** One source at a time, with role, dates, coverage and useful limits. */
export function explainSource(source = {}, snapshot = {}) {
  const role = sourceRoles[source.id] ?? {
    role: evidenceDescription(source.evidenceStatus), use: 'Retained as a supplied reference for this project.',
    limit: 'Use only for the purpose, date and subject described by this source. No broader model claim is implied.',
  };
  const counts = {
    performance: list(snapshot.performance).filter(row => row.sourceId === source.id).length,
    arena: list(snapshot.arena).filter(row => row.sourceId === source.id).length,
    criteria: list(snapshot.criteria).filter(row => row.sourceId === source.id).length,
    responsible: list(snapshot.responsibleAI).filter(row => row.sourceId === source.id).length,
  };
  const facts = [fact('Kind of reference', role.role), fact('Published or assessed', displayDate(source.publicationDate ?? source.date))];
  if (source.retrievalDate) facts.push(fact('Retrieved for the reference package', displayDate(source.retrievalDate)));
  const coverage = [];
  if (counts.performance) coverage.push(`${number(counts.performance)} task-category results`);
  if (counts.arena) coverage.push(`${number(counts.arena)} comparison results`);
  if (counts.criteria) coverage.push(`${number(counts.criteria)} guideline or assessment definitions`);
  if (counts.responsible) coverage.push(`${number(counts.responsible)} historical disclosure entries`);
  if (coverage.length) facts.push(fact('Included in this package', coverage.join('; ')));
  if (source.provenance?.file) facts.push(fact('Supplied workbook', source.provenance.file));
  const result = section(source.title ?? 'Source reference', { paragraphs: [role.use, role.limit], facts, url: source.url ?? null });
  if (source.attribution) result.sections.push(section('Attribution', { paragraphs: [source.attribution] }));
  if (source.id === 'livebench-2026-10-25') result.sections.push(section('A note about the publisher’s overall leaderboard', { paragraphs: [
    'The supplied notes and deployed overall leaderboard describe different overall weights. The project preserves that discrepancy. This review does not use the overall leaderboard weights: its selected task category carries weight 1.',
  ] }));
  return result;
}

function preferencesSection(audit = {}) {
  const p = audit.preferences ?? {};
  const preset = audit.preset ?? {};
  const priority = p.priority === 'cost' ? 'Lower cost requested, but comparable costs are unavailable' : p.priority === 'speed' ? 'Faster responses requested, but comparable speeds are unavailable' : 'Relevant benchmark performance';
  const facts = [
    fact('Preset used for this review', preset.name ?? 'No named preset recorded'),
    fact('Settings saved or temporary', preset.temporaryChanges ? 'Temporary changes were used; the saved preset was not overwritten' : 'No temporary changes were recorded'),
    fact('Priority', priority),
    fact('Output-format suggestions', p.offerFormat === false ? 'Off' : 'On'),
    fact('Questions about missing context', p.offerContext === false ? 'Off' : 'On'),
    fact('Assumptions and counterevidence suggestions', p.offerAssumptions === false ? 'Off' : 'On'),
    fact('Verified free access required', p.requireVerifiedFree ? 'Yes; unknown access cannot satisfy this requirement' : 'No'),
    fact('Excluded families or models', list(p.excludedFamilies).length ? list(p.excludedFamilies).join(', ') : 'None'),
  ];
  return section('The preferences actually used', { facts });
}

function candidateSection(candidate, snapshot, audit, shortlist) {
  const source = sourceFor(candidate.sourceId, snapshot, audit);
  const score = Number.isFinite(candidate.score) ? candidate.score : null;
  const peers = shortlist.filter(item => item.modelId !== candidate.modelId && item.rank === candidate.rank);
  const facts = [fact('Exact model', candidate.name ?? nameFor(candidate.modelId, snapshot)), ...configurationFacts(candidate.configuration)];
  if (candidate.rank) facts.push(fact('Shortlist position', peers.length ? `Joint position ${candidate.rank}` : `Position ${candidate.rank}`));
  facts.push(fact('Fit wording', candidate.fitLabel ?? 'Not enough evidence'));
  if (score !== null) facts.push(fact('Benchmark result', `${number(score)} points out of 100`));
  else facts.push(fact('Benchmark result', 'Not available; no zero score was substituted'));
  const paragraphs = [];
  if (score !== null) {
    const value = candidate.normalizedValue ?? candidate.nativeValue;
    const weight = candidate.weight;
    const total = candidate.weightSum;
    paragraphs.push(`The comparison uses the published ${metricName(candidate.metric)} result for this exact model and recorded settings.`);
    if (Number.isFinite(value) && Number.isFinite(weight) && Number.isFinite(total) && total > 0) paragraphs.push(`Calculation: ${number(value)} points × weight ${number(weight)}, divided by the total weight of ${number(total)}, gives ${number(score)} points.`);
    if (source) facts.push(fact('Benchmark source', source.title), fact('Source date', displayDate(candidate.snapshotDate ?? source.publicationDate ?? source.date)));
    if (peers.length) paragraphs.push(`This shares a position with ${peers.map(peer => peer.family ?? peer.name).join(' and ')}. Alphabetical display order does not break the tie.`);
    paragraphs.push('The fit label is a provisional project choice. A higher result does not show that this model will reliably do better on your particular prompt.');
  } else paragraphs.push('A matching result is missing or unsuitable for this comparison. The model is left unranked rather than given a low score.');
  const recordSections = list(candidate.evidenceRecords).map((record, index) => section(`Published result${candidate.evidenceRecords.length > 1 ? ` ${index + 1}` : ''}`, {
    facts: [fact('Task category', metricName(record.metric)), fact('Original published result', Number.isFinite(record.value) ? `${number(record.value)} points out of 100` : 'Not available'), fact('Published or assessed', displayDate(record.snapshotDate))],
    sections: [locatorSection(record.locator)].filter(Boolean),
  }));
  return section(candidate.name ?? nameFor(candidate.modelId, snapshot), { paragraphs, facts, sections: recordSections });
}

/** Exact-model detail for a shortlist card or a known current model. */
export function explainCandidate(candidate = {}, snapshot = {}, shortlist = []) {
  return candidateSection(candidate ?? {}, snapshot, { sources: list(snapshot.sources) }, list(shortlist));
}

/** A readable account of the actual review, including numbers only where used. */
export function explainReview(review = {}, snapshot = {}) {
  const audit = review.audit ?? review;
  const task = audit.task ?? review.interpretation ?? {};
  const profile = audit.profile ?? {};
  const active = list(profile.activeMetrics);
  const ranking = list(review.ranking);
  const calculations = list(audit.calculations);
  const excluded = list(audit.filters).filter(row => row.included === false);
  const missing = list(audit.missingEvidence);
  const unranked = list(review.unranked);
  const actualSources = list(audit.sources);
  const overview = section('How this review reached its result', {
    paragraphs: [
      'The wizard checked your supplied text with local rules, used the preferences shown here, and looked for matching results in the bundled reference documents. No remote AI service was called.',
      calculations.length ? 'The shortlist comes from the matching published task-category results. The prompt findings and suggested wording are separate local checks.' : 'The supplied evidence does not support a ranked comparison under this task and these settings. Prompt feedback can still be useful.',
    ],
    facts: [fact('Task used', task.summary ?? task.label ?? 'Not specified'), fact('Interpretation', task.corrected ? 'Corrected by you' : 'Suggested by local rules; you can correct it'), fact('Model versions with matching results', number(calculations.length)), fact('Model versions excluded by your settings', number(excluded.length))],
    sections: [preferencesSection(audit)],
  });
  const comparison = section('What counts toward the comparison', {
    paragraphs: active.length ? [
      `Every scored model must have a published result for the same ${active.map(m => metricName(m.id)).join(' and ')} category. Each result must match that model’s recorded version and settings; different models need not use identical effort settings or testing setups.`,
      'The original 0–100 values are retained. The category is a rough guide to the task, not a test of this particular prompt.',
      'Arena results, usability guidelines, risk frameworks and historical disclosure assessments are not added to this numerical score.',
    ] : [`This reference package has no supported model comparison for “${task.label ?? task.summary ?? 'this task'}”. This is a gap in the prototype’s evidence, not a step you forgot to complete. No numerical fit assessment is made; missing evidence is not a zero or a Limited fit result.`,
      'You can still refine the prompt or keep using your current model. Change the task only if the interpretation is wrong.'],
    facts: [fact('Reference release', displayDate(profile.snapshotDate)), fact('Treatment of missing values', 'Leave the model unranked; never substitute zero'), fact('Equal scores', 'Share a position; ties remain visible at the shortlist boundary')],
    table: active.length ? { columns: ['Task category', 'Weight', 'Treatment of the published value'], rows: active.map(m => [metricName(m.id), number(m.weight), m.normalization === 'identity' ? 'Use the original value without rescaling' : 'See the recorded conversion before comparing']) } : null,
    sections: [],
  });
  const bands = list(audit.labelPolicy?.bands).slice().sort((a, b) => b.minimum - a.minimum);
  if (active.length && bands.length) comparison.sections.push(section('What the fit words mean', {
    paragraphs: ['These thresholds are provisional choices for this class prototype. They have not been calibrated as success probabilities. The first-ranked model does not automatically receive the strongest fit label.'],
    table: { columns: ['Wording', 'Rule used'], rows: bands.map((band, index) => [band.label, `${number(band.minimum)}${index === 0 ? ' or more' : ` to below ${number(bands[index - 1].minimum)}`} points`]) },
    facts: [fact('Rule version', audit.labelPolicy.version ?? 'Not recorded')],
  }));
  if (calculations.length) {
    const familyResults = list(review.allFamilyResults);
    const selected = new Set(ranking.map(item => item.modelId));
    comparison.sections.push(section('Why these families appear in the shortlist', {
      paragraphs: [
        'First, the wizard compares exact model versions and their recorded settings. It keeps each version’s own result intact.',
        'To avoid filling the shortlist with versions from one family, it uses that family’s highest-scoring whole version for this task. It never combines the best pieces of different versions into one result.',
        'It then shows the top three families, keeping equal-scoring ties at the cutoff. Other versions can have valid results without appearing in the short list; being absent does not mean their evidence is missing.',
      ],
      facts: [fact('Exact versions compared', number(calculations.length)), fact('Families with matching results', familyResults.length ? number(familyResults.length) : 'Not recorded'), fact('Families shown', number(ranking.length))],
      table: familyResults.length ? { columns: ['Family', 'Version representing this family', 'Test result', 'Shown in shortlist?'], rows: familyResults.map(item => {
        const peers = ranking.filter(peer => peer.modelId !== item.modelId && peer.rank === item.rank);
        const selection = selected.has(item.modelId) ? `${peers.length ? 'Yes — joint position' : 'Yes — position'} ${item.rank}` : 'No — below the shortlist cutoff';
        return [item.family ?? 'Family not recorded', item.name ?? nameFor(item.modelId, snapshot), `${number(item.score)} points out of 100`, selection];
      }) } : null,
      sections: familyResults.filter(item => list(item.tiedVariants).length).map(item => section(`Equal-scoring versions in ${item.family}`, {
        paragraphs: [`The displayed version is ${item.name}. These other versions from the same family have the same result for this task: ${item.tiedVariants.map(id => nameFor(id, snapshot)).join(', ')}. The display choice does not establish an advantage between them.`],
      })),
    }));
  }
  const missingIds = new Set(missing.map(row => row.modelId));
  const unrankedRows = unranked.filter(row => !missingIds.has(row.modelId)).map(row => [
    row.name ?? nameFor(row.modelId, snapshot),
    'Not enough matching evidence',
    active.length ? missingReason(row.reason) : 'This prototype has no supported test comparison for the interpreted task',
  ]);
  const filterRows = [
    ...excluded.map(row => [nameFor(row.modelId, snapshot), 'Excluded by your settings', row.rule === 'excluded_family' ? 'You excluded this family or model' : row.rule === 'require_verified_free' ? 'Free consumer access has not been verified' : row.reason ?? 'Did not meet the active settings']),
    ...missing.map(row => [nameFor(row.modelId, snapshot), 'Not enough matching evidence', missingReason(row.reason)]),
    ...unrankedRows,
  ];
  const filters = section('Which options were left out, and why', {
    paragraphs: ['A model can be excluded by your preferences, or remain unranked because the required evidence is unavailable. Neither situation is evidence of poor performance.'],
    table: filterRows.length ? { columns: ['Model', 'What happened', 'Reason'], rows: filterRows } : null,
  });
  if (!active.length) filters.paragraphs.push(`No model comparison is supported for the interpreted task in this prototype${unranked.length ? `, so ${number(unranked.length)} included model versions remain unranked` : ''}. Continue with prompt feedback or your current model; correct the task only if it was misread.`);
  else if (!filterRows.length) filters.paragraphs.push('Every included version had the evidence required for this comparison, and your settings excluded none. Only the leading families appear in the shortlist; the comparison explanation shows how they were selected.');
  const sources = actualSources.map(source => explainSource(source, snapshot));
  const limitations = section('What this result cannot tell you', {
    items: [...new Set(list(review.limitations?.length ? review.limitations : audit.limitations).filter(value => typeof value === 'string').map(ordinaryLimit))],
  });
  if (!limitations.items.length) limitations.items.push('The reference package does not verify current consumer access, price, speed, or how a model will respond to this prompt.');
  const candidates = calculations.map(candidate => candidateSection({ ...candidate, rank: ranking.find(row => row.modelId === candidate.modelId)?.rank }, snapshot, audit, ranking));
  return { overview, comparison, candidates, filters, sources, limitations };
}

const checkLabels = {
  'instruction-conflict': 'How much help the prompt asks for', 'rewrite-conflict': 'Whether rewriting is allowed',
  'length-conflict': 'Whether the word limits can both be met', 'leading-premise': 'Whether a conclusion is assumed in advance',
  'task-clarity': 'What action the recipient should take', 'subject-clarity': 'What the action concerns',
  'outcome-clarity': 'What result is wanted', 'missing-material': 'Whether referenced material was supplied',
  'audience-context': 'Who the answer is for', 'output-format': 'How the answer should be presented',
  'success-criteria': 'What a useful result should achieve', 'scope-bounds': 'How broad the task should be',
  'domain-context': 'Relevant setting, tools or constraints',
};

/** All source definitions are accounted for without treating them as text tests. */
export function explainCriteriaCoverage(analysis = {}, snapshot = {}) {
  const rows = list(analysis.coverage);
  const considered = list(analysis.checks).length;
  const deferred = list(analysis.checks).filter(check => check.status === 'not_assessed' || check.executed === false).length;
  const modes = [
    ['prompt_check', 'Criteria linked to local prompt checks', 'These criteria inform specific wording checks. No matching cue means only that these rules did not flag one; it is not a pass for the criterion.'],
    ['workflow', 'Criteria implemented through wizard controls', 'These concern how the wizard explains, asks, saves, recovers or leaves control with you. Their implementation is not an observed usability or accessibility pass.'],
    ['external_evidence', 'Criteria that require other evidence', 'These need a model evaluation, provider disclosure, observed use or another assessment. Prompt wording cannot establish them, and the wizard does not invent a grade.'],
  ];
  const readableStatus = value => ({ workflow_control: 'Wizard control; not evaluated here', not_assessed: 'Other evidence needed', no_cue_found: 'No cue flagged; not a pass', needs_attention: 'A related issue needs your decision', review: 'A related point is worth checking' })[value] ?? 'Not assessed by this review';
  return section('How the complete reference set is used', {
    paragraphs: ['Every supplied definition has an explicit role. Several guidelines can support the same check; they do not multiply the evidence or create a numerical prompt score.'],
    facts: [fact('Local checks considered', number(considered)), fact('Checks applied to this input', number(considered - deferred)), ...(deferred ? [fact('Checks not applied to this request', number(deferred))] : []), fact('Reference criteria accounted for', rows.length ? number(rows.length) : 'Coverage was not recorded for this check'), fact('Definitions in this reference package', number(list(snapshot.criteria).length))],
    sections: modes.map(([mode, title, explanation]) => {
      const selected = rows.filter(row => row.mode === mode);
      return section(title, {
        paragraphs: [explanation], facts: [fact('Definitions', number(selected.length))],
        table: selected.length ? { columns: ['Guideline', 'How it applies', 'This review'], rows: selected.map(row => [`${row.label ?? 'Guideline'} (${row.id})`, row.explanation ?? 'See the source definition and scope.', readableStatus(row.status)]) } : null,
      });
    }),
  });
}

/** Findings, concrete excerpts and source-linked rubric explanations. */
export function explainAnalysis(record = {}, snapshot = {}) {
  const analysis = record.analysis ?? record;
  const input = record.input ?? analysis.input ?? {};
  const intent = analysis.learningIntent ?? {};
  const result = section('What the prompt checks looked at', {
    paragraphs: ['The wizard checked the draft, included context and answers for missing task details, conflicting directions and relevant evidence or risk cues. Each rule has a limited scope; it can miss or misread complex instructions.'],
    facts: [fact('Check requested through', record.origin ?? 'Manual review'), fact('How much help you asked for', helpName(intent.helpMode)), fact('Doing your own work', intent.detected ? 'You explicitly asked to keep your own reasoning or answer' : 'No specific request to keep the reasoning or answer your own was found')],
    table: { columns: ['Check', 'What the local rules found'], rows: list(analysis.checks).map(check => [check.label ?? check.title ?? checkLabels[check.id] ?? 'Additional prompt check', check.status === 'not_assessed' ? analysis.readiness?.status === 'clarify' ? 'Waiting for task details' : 'Not used for this request' : evidenceDescription(check.status)]) },
    items: list(analysis.limits).filter(value => typeof value === 'string').map(ordinaryLimit),
    sections: [],
  });
  if (analysis.readiness) result.sections.push(section(analysis.readiness.label ?? 'What to clarify next', { paragraphs: [analysis.readiness.summary].filter(value => typeof value === 'string') }));
  if (analysis.taskDepth?.profiles?.length) result.sections.push(section('Task-specific feedback', { paragraphs: ['The selected task areas guide the follow-up questions. Checks for other tasks are left unused; an unused check is not a failure. Supplied details are not verified as true.'], facts: [fact('Requested work', analysis.taskDepth.profiles.map(profile => profile.label).join('; ')), fact('Task-specific checks applied', number(analysis.taskDepth.appliedChecks))] }));
  if (input.goal) result.sections.push(section('Your supplied goal', { paragraphs: [input.goal] }));
  const contexts = Array.isArray(input.context) ? input.context : [input.context];
  if (contexts.some(value => typeof value === 'string' && value.trim())) result.sections.push(section('Context included in the check', { paragraphs: contexts.filter(value => typeof value === 'string' && value.trim()) }));
  for (const finding of list(analysis.findings)) {
    const details = section(finding.title ?? 'Prompt finding', {
      paragraphs: [finding.explanation, finding.action].filter(value => typeof value === 'string' && value.trim()),
      facts: [fact('Status', evidenceDescription(finding.status)), fact('Effect of the suggested change', 'Proposed; not tested')],
      sections: [],
    });
    if (finding.clarification?.prompt) details.paragraphs.push(`Question to refine this: ${finding.clarification.prompt}`);
    if (list(finding.evidence).length) details.sections.push(section('The wording that led to this flag', { facts: list(finding.evidence).map(item => fact(item.section ?? 'From your prompt', item.text)) }));
    for (const ref of list(finding.criterionRefs)) {
      const definition = list(snapshot.criteria).find(item => item.id === ref.id && item.sourceId === ref.sourceId) ?? ref;
      const source = sourceFor(ref.sourceId, snapshot);
      const rubric = section(definition.label ?? ref.label ?? 'Related guideline', {
        paragraphs: [definition.description, definition.check].filter(value => typeof value === 'string' && value.trim()),
        facts: [fact('Related source', source?.title ?? 'Source not recorded'), fact('Reference in the workbook', ref.id)],
        url: source?.url ?? null,
        sections: [locatorSection(definition.locator ?? ref.locator)].filter(Boolean),
      });
      details.sections.push(rubric);
    }
    result.sections.push(details);
  }
  result.sections.push(section('How the guidelines are being used', { paragraphs: [
    'The imported guidelines help explain how the Librarian should respond to the issue. They are not official grades of your prompt, a student or a model. Related guidelines can describe the same issue; they are not separate experiments.',
    'The group has not established that these wording changes improve learning, safety or response quality. The benchmark comparison is a separate part of the review.',
    'The complete criteria view distinguishes local prompt checks from wizard controls and definitions requiring other evidence. It does not turn every reference definition into an automatic prompt test.',
  ] }));
  return result;
}

/** A readable source-to-proposal record, including exact before/after edits. */
export function explainRevision(value = {}, currentText) {
  const record = value.record ?? value;
  const preview = typeof currentText === 'string' ? currentText : typeof value.text === 'string' ? value.text : record.text ?? '';
  const input = record.inputRecord ?? {};
  const validation = value.previewValidation ?? record.currentPreviewValidation ?? record.validation ?? {};
  const validationKnown = typeof validation.requiresResolution === 'boolean';
  const result = section('How the initial preview was built', {
    paragraphs: [
      'The initial Build arranged the supplied information using local rules. That step did not call an AI service or look up new facts.',
      'Later manual edits or optional AI wording can replace that text. The recorded inputs and changes below describe the initial build and may differ from the current preview.',
      'The original stays available. Generating or editing this proposal does not replace the draft until you choose Use this revision.',
    ],
    facts: [fact('Chosen help level', helpName(input.resolution?.helpLevel ?? validation.resolution?.helpLevel)), fact('Clarification answers included', number(list(input.answers).length)), fact('Optional additions included', number(list(input.suggestions).length)), fact('Changed after the initial build', typeof record.text !== 'string' ? 'Not recorded' : preview !== record.text ? 'Yes; the current preview differs from the initial build' : 'No'), fact('Conflicting help instructions', !validationKnown ? 'No check result recorded' : validation.requiresResolution ? 'Still present; resolve them before Use or Copy' : 'None found by the available rules')],
    sections: [],
  });
  if (record.sourcePrompt) result.sections.push(section('The starting draft', { paragraphs: [record.sourcePrompt] }));
  if (validation.requiresClarification) result.sections.unshift(section('The intended task still needs clarification', { paragraphs: [validation.clarificationMessage ?? 'State the action you want and what it concerns before using this proposal.'] }));
  const contexts = Array.isArray(input.context) ? input.context : [input.context];
  if (contexts.some(value => typeof value === 'string' && value.trim())) result.sections.push(section('Context you supplied', { paragraphs: contexts.filter(value => typeof value === 'string' && value.trim()) }));
  if (input.goal) result.sections.push(section('The outcome you supplied', { paragraphs: [input.goal] }));
  for (const answer of list(input.answers)) result.sections.push(section(answer.question || 'Your clarification', { paragraphs: [answer.answer].filter(value => typeof value === 'string') }));
  for (const suggestion of list(input.suggestions)) result.sections.push(section(suggestion.purpose || 'Selected addition', { paragraphs: [suggestion.text].filter(value => typeof value === 'string') }));
  for (const change of list(record.changes)) result.sections.push(section(change.purpose ?? 'Recorded change', {
    paragraphs: [change.detail].filter(value => typeof value === 'string' && value.trim()),
    facts: [present(change.before) ? fact('Before', change.before) : null, present(change.after) ? fact('In the proposal', change.after) : null].filter(Boolean),
  }));
  for (const issue of list(record.unresolved)) result.sections.push(section(typeof issue === 'string' ? 'A detail still needs attention' : issue.question ?? 'A detail still needs attention', {
    paragraphs: [typeof issue === 'string' ? issue : issue.detail ?? issue.message].filter(value => typeof value === 'string' && value.trim()),
  }));
  result.sections.push(section('Limits of this proposal', { paragraphs: [
    'The rules can organize supplied information and catch some common conflicts. They do not guarantee a complete interpretation, a successful response, or a learning benefit. Review the whole proposal before using it.',
  ] }));
  return result;
}
