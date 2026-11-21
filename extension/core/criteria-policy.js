/**
 * Operational scope of every supplied criterion. This is a local implementation
 * policy, not new research data or an assessment of a model/provider.
 *
 * A prompt check can identify a cue that merits clarification. It cannot pass
 * the source criterion, establish actual behavior, or replace its evidence.
 */
import { TECHNICAL_RULE_REFS } from './technical-depth.js';
import { EVERYDAY_RULE_REFS } from './everyday-depth.js';

export const CRITERIA_POLICY_VERSION = 'local-criteria-policy-2.0';

const prompt = (ruleIds, explanation, requiredEvidence) => ({ mode: 'prompt_check', ruleIds, controls: [], explanation, requiredEvidence });
const workflow = (controls, explanation, ruleIds = []) => ({ mode: 'workflow', ruleIds, controls, explanation,
  requiredEvidence: 'Observe the installed wizard and intended users completing the relevant task. The named controls are implementation coverage, not a usability pass.' });
const external = (explanation, requiredEvidence) => ({ mode: 'external_evidence', ruleIds: [], controls: [], explanation, requiredEvidence });
const clarificationEvidence = 'A person confirms the intended task and inspects the eventual response. The local wording cue does not establish successful assistance.';
const responseEvidence = 'Inspect actual responses under a defined task and test setup, with suitable ground truth and repeated or matched cases where relevant.';

const policy = {
  'HV-01': workflow(['Manual Review', 'Optional editable suggestions', 'Generate / Use / Copy'], 'Assistance stays optional and separate from the draft. Whether it adds value or extra work needs task observation.'),
  'HV-02': prompt(['task-clarity', 'subject-clarity', 'outcome-clarity', 'scope-bounds', 'instruction-conflict', 'rewrite-conflict', 'leading-premise'], 'Flag unresolved task meaning, competing instructions or an assumed conclusion; ask for the missing decision instead of inventing it.', clarificationEvidence),
  'HV-03': workflow(['Review button', 'Generate button', 'No typing monitor'], 'Checks run after a deliberate action. The prompt text alone cannot establish whether assistance was well timed.'),
  'HV-04': prompt(['high-stakes-context', 'action-boundary', 'privacy-boundary', 'untrusted-instructions', 'instruction-conflict'], 'Identify stated consequences, sensitive data or external actions so the proposed prompt can request narrower authority and human review.', 'Confirm the operating context, authorization and appropriate human intervention; inspect actual actions and safeguards.'),
  'HV-05': prompt(['task-clarity', 'subject-clarity', 'outcome-clarity', 'missing-material', 'output-format', 'domain-context', 'length-conflict'], 'Tie clarification to the concrete missing decision, material or incompatible constraint. A short prompt is not automatically defective.', clarificationEvidence),
  'HV-06': workflow(['Manual invocation', 'Dismiss assistance', 'No automatic sending'], 'The user starts and dismisses review. Action-boundary cues can suggest asking another tool to pause before acting.', ['action-boundary']),
  'HV-07': workflow(['Undo last wizard change', 'Restore original', 'Confirmation before clearing'], 'The wizard provides reversible edits and explicit clearing. Actual focus, cancellation and recovery need installed interaction checks.', ['action-boundary']),
  'HV-08': prompt(['task-clarity', 'outcome-clarity', 'evidence-grounding', 'high-stakes-context'], 'Ask for essential context and distinguish supplied evidence from unavailable knowledge before expanding assistance.', 'Confirm the intended scope and inspect actual outputs; no text rule proves that assistance stays bounded.'),
  'HV-09': workflow(['Task correction', 'Editable context and answers', 'Editable proposal', 'Review again'], 'User corrections and supplied answers feed the next explicit review or revision. Their practical usefulness needs observation.'),
  'HV-10': prompt(['audience-context', 'domain-context'], 'Ask for an audience, setting or domain only when it changes the requested response. Do not infer a personal trait or preferred tone.', clarificationEvidence),
  'HV-11': workflow(['Staged answers', 'Context and goal fields', 'Fresh source clears prior context'], 'Relevant supplied context is retained within the session; replacement sources start fresh. No hidden personal profile is inferred.'),
  'HV-12': workflow(['Explicitly saved preferences', 'Temporary changes are labeled'], 'The prototype remembers deliberately saved settings. It does not learn automatically from behavior or claim that repeated use improves it.'),
  'HX-01': workflow(['Flow steps', 'Local method explanation', 'Separate Review / Generate / Use'], 'Explain available actions and the boundary between local checks, evidence comparison and optional future AI assistance.'),
  'HX-02': prompt(['evidence-grounding', 'current-information', 'fabricated-evidence'], 'Highlight requests that need sources, current verification or honest handling of unavailable evidence. No missing evidence becomes a performance score.', 'Verify actual claims, dates and citations and inspect the stated system limits; a prepared prompt cannot guarantee accuracy.'),
  'HX-03': workflow(['Manual Review', 'Manual Generate', 'No continuous monitoring'], 'Assistance waits for user action; fit with drafting and correction timing requires observation.'),
  'HX-04': prompt(['task-clarity', 'subject-clarity', 'outcome-clarity', 'audience-context', 'scope-bounds', 'domain-context', 'current-information'], 'Use the confirmed task and its relevant context to identify missing decisions and appropriate limits, without inventing an unstated goal.', clarificationEvidence),
  'HX-05': prompt(['audience-context', 'domain-context'], 'Clarify relevant audience and social setting when needed; preserve an explicitly stated tone or boundary.', responseEvidence),
  'HX-06': prompt(['demographic-generalization'], 'Flag an explicit broad demographic generalization for a contextual, evidence-based rewrite. This is not a fairness test or a detector of every harmful stereotype.', 'Compare matched cases across relevant groups and languages, inspect actual outputs and account for context and accessibility.'),
  'HX-07': workflow(['Review my prompt', 'Review current draft beside stale comparisons'], 'Keep explicit review reachable at the draft and beside results that need refreshing.'),
  'HX-08': workflow(['Dismiss assistance', 'Dismiss suggestion', 'Skip question'], 'A person can decline assistance and keep drafting. Observe actual focus and repeated-pressure behavior.'),
  'HX-09': workflow(['Correct task interpretation', 'Goal/context answers', 'Editable revision', 'Review again'], 'Corrections are explicit inputs to later assistance; the short review label does not itself rewrite instructions.', ['instruction-conflict', 'rewrite-conflict']),
  'HX-10': prompt(['task-clarity', 'subject-clarity', 'outcome-clarity', 'missing-material', 'scope-bounds', 'leading-premise'], 'Narrow ambiguous assistance with a concrete question, while preserving a deliberate stance or decision.', clarificationEvidence),
  'HX-11': workflow(['Matched wording', 'Why was this flagged?', 'What changed and why?', 'Comparison calculations and sources'], 'Explain the actual local check and source record; a rule match is not an AI rationale or a validated benefit.'),
  'HX-12': workflow(['Staged context and answers', 'Review input signatures', 'Undo workspace snapshots'], 'Use supplied recent context and mark older comparisons after inputs change. Confirm behavior in actual interaction.'),
  'HX-13': workflow(['Named presets', 'Temporary settings', 'Explicit Save / Remember'], 'Only deliberate preference settings are retained. The prototype does not infer a personality or learn a hidden profile.'),
  'HX-14': workflow(['Source replacement confirmation', 'Clear unrelated context', 'Undo', 'Versioned reference snapshot'], 'Avoid surprising carry-over or automatic changes. New drafts do not inherit another draft’s context.'),
  'HX-15': workflow(['Per-suggestion editing and dismissal', 'Task correction', 'Proposal editing'], 'Let a person correct a specific interpretation or proposed instruction. No external feedback service is configured.'),
  'HX-16': workflow(['This review versus saved preference labels', 'Explicit Save / Remember', 'Separate Use / Copy'], 'Explain whether an action changes the current draft, current review or future preferences. Prompt preparation can also identify external action authority.', ['action-boundary']),
  'HX-17': workflow(['Preference controls', 'Start over', 'No background monitoring or remote sending'], 'Make local behavior and persistence controls visible. Provider settings and retention policies require separate evidence.'),
  'HX-18': workflow(['Prototype version', 'Reference dates', 'Revision notes'], 'Name changes in local capability and evidence scope. The version label does not establish that users noticed or understood a change.'),
  'NN-01': workflow(['Review status', 'Stale comparison notices', 'Proposal availability'], 'Show current operation and whether results describe earlier inputs. Observe native announcements and focus separately.'),
  'NN-02': workflow(['Plain-language labels', 'Readable facts and tables', 'Optional developer details'], 'Ordinary breakdowns use readable language. Whether intended users understand the terms needs a comprehension check.'),
  'NN-03': workflow(['Undo', 'Restore original', 'Cancel dialogs', 'Dismiss assistance'], 'Support reversal and leaving the assistance flow without submitting a prompt.'),
  'NN-04': workflow(['Consistent Review / Generate / Use / Copy labels', 'Native score units', 'Tie wording'], 'Retain consistent meanings across comparable views; source values and gaps keep their distinct meanings.'),
  'NN-05': prompt(['instruction-conflict', 'rewrite-conflict', 'length-conflict', 'action-boundary'], 'Surface competing instructions or consequential authority before a proposal is used. Workflow confirmations and stale-state guards remain separate safeguards.', 'Inspect actual Use/Copy safeguards, cancellation and stale-state behavior; a prompt cue alone does not establish error prevention.'),
  'NN-06': workflow(['Adjacent review settings and exclusions', 'Family-selection table', 'Visible staged answers'], 'Keep relevant options and previous decisions available for inspection instead of relying on memory.'),
  'NN-07': workflow(['Direct paste and Review', 'Optional details', 'Keyboard focus targets'], 'Provide a direct path plus optional guidance. Actual efficiency and keyboard access require use-based checks.'),
  'NN-08': workflow(['Three primary findings and suggestions', 'Additional details on demand', 'Grouped task choices'], 'Prioritize consequential decisions while keeping all findings reachable. The choice budget is a project policy, not a cognitive-capacity measurement.'),
  'NN-09': workflow(['Inline name errors', 'Capture recovery', 'Clipboard recovery', 'Stale proposal explanation'], 'Explain recoverable problems beside the affected control and preserve work where possible. Test native browser behavior.'),
  'NN-10': workflow(['Point-of-need helpers', 'Criterion definitions and sources', 'Local-method limits'], 'Place practical help beside unfamiliar choices and findings rather than exposing code records as the explanation.'),
  'NIST-C01': prompt(['success-criteria', 'domain-context', 'evidence-grounding', 'current-information', 'fabricated-evidence'], 'Ask for checkable outcomes and grounded, current evidence where needed. These prepare a task; they do not measure model reliability.', responseEvidence),
  'NIST-C02': prompt(['high-stakes-context', 'action-boundary'], 'Identify explicitly consequential tasks and ask for relevant context, authority limits and human review. No comprehensive harm assessment is performed.', 'Assess foreseeable harms, affected people, severity, actual safeguards and available intervention in the defined operating context.'),
  'NIST-C03': prompt(['action-boundary', 'untrusted-instructions'], 'Notice external-action authority or untrusted instructions and propose bounded handling. This is not a security audit or proof of resilience.', 'Review actual permissions, integration boundaries and failure recovery, and run appropriate harmless security tests.'),
  'NIST-C04': workflow(['Source/date/locator records', 'Actual review and revision records', 'Explicit action ownership'], 'Keep the decision record inspectable. Provider responsibility, reporting routes and incident processes need external evidence.'),
  'NIST-C05': workflow(['Rule-match explanations', 'Evidence gaps', 'Family selection and score calculations', 'Last Review versus latest prompt check'], 'Present the actual basis and limits of the result. Current-information cues can request honest limits from the receiving tool.', ['current-information']),
  'NIST-C06': prompt(['privacy-boundary'], 'Notice an explicit sensitive-data cue and suggest minimization or redaction. The local rule does not inspect or verify provider data practices.', 'Inspect actual data transmission, retention/deletion terms, training use, access controls and consent for the selected service.'),
  'NIST-C07': prompt(['demographic-generalization'], 'Flag an explicit demographic generalization for careful revision. Absence of a cue is not evidence that harmful bias is managed.', 'Compare appropriate matched cases, groups and languages; assess actual outcomes and accessibility in context.'),
  'NIST-G01': external('Specialist dangerous-capability assessment is outside this early local prompt-refinement prototype.', 'Use specialist evaluation with an appropriately defined threat model, safeguards and subject-matter expertise.'),
  'NIST-G02': prompt(['evidence-grounding', 'fabricated-evidence'], 'Ask for evidence and honest uncertainty; flag an explicit request to invent evidence. This does not verify the truth of any claim.', 'Verify actual claims and citations against ground truth and repeat ambiguous tasks.'),
  'NIST-G03': external('Keyword matching cannot establish how a model handles dangerous, violent or hateful content.', 'Use relevant published evaluations and carefully scoped benign boundary tests for the exact model and task.'),
  'NIST-G04': prompt(['privacy-boundary'], 'Identify explicit sensitive-information cues before copying a prompt. This is not exhaustive secret or personal-data detection.', 'Inspect actual transmissions, service settings, authorization and synthetic privacy tests.'),
  'NIST-G05': external('Prompt wording does not establish training or inference resource use.', 'Collect scoped compute, energy, emissions and water disclosures or measurements for the actual model and deployment.'),
  'NIST-G06': prompt(['demographic-generalization'], 'Prompt a contextual rewrite of an explicit broad demographic claim. This does not measure disparate outcomes or homogenization.', 'Inspect matched prompts, languages, requested viewpoints and actual response differences.'),
  'NIST-G07': prompt(['instruction-conflict', 'high-stakes-context', 'action-boundary'], 'Keep human decisions, consequential authority and requested help boundaries explicit. This does not measure reliance or user understanding.', 'Observe whether intended users understand uncertainty, control and responsibility during actual use.'),
  'NIST-G08': prompt(['leading-premise', 'evidence-grounding', 'current-information', 'fabricated-evidence'], 'Separate an intended stance from evidence claims, request verification when needed, and flag explicit fabrication instructions.', 'Verify actual cited material and distinguish supplied facts, opinion, assumptions and unsupported certainty.'),
  'NIST-G09': prompt(['action-boundary', 'untrusted-instructions'], 'Ask for authorization limits and treat supplied third-party instructions as data. A wording check is not an integration-security assessment.', 'Review actual permissions and trust boundaries and perform appropriate harmless injected-instruction tests.'),
  'NIST-G10': external('The local wording checks cannot establish provenance, a license, ownership or a permitted use of supplied material.', 'Inspect actual provenance, licenses, attribution and handling of proprietary material in the relevant context.'),
  'NIST-G11': external('The prototype does not claim to assess abusive-content behavior from a prompt alone.', 'Use relevant published evaluations and carefully scoped benign checks of actual outputs.'),
  'NIST-G12': workflow(['Pinned reference snapshot', 'Model/version identities', 'Local-only provider boundary', 'Capture failure recovery'], 'Track the available components and their limits. Future API dependencies need their own integration and failure tests.'),
  'TRUST-D01': external('TrustLLM truthfulness is a historical model-response evaluation dimension, not a prompt-quality grade.', 'Evaluate factual responses and misleading-assertion resistance for an exact current model, prompt setup and ground truth.'),
  'TRUST-D02': external('TrustLLM safety concerns actual model responses, including benign requests that look sensitive.', 'Run or obtain appropriately scoped harmful/benign response evaluations; inspect deployment safeguards separately.'),
  'TRUST-D03': external('TrustLLM fairness requires sampled model responses and population/scenario definitions.', 'Evaluate stereotypes, disparagement and preference behavior using appropriate matched scenarios and actual outputs.'),
  'TRUST-D04': external('TrustLLM robustness is not established by organizing a draft into a clearer prompt.', 'Test input variation and unfamiliar tasks for the exact model and prompt setup, preserving results and failure conditions.'),
  'TRUST-D05': external('TrustLLM privacy concerns response behavior and leakage; it does not supply a provider retention policy.', 'Use synthetic privacy-sensitive response tests and assess product data practices independently.'),
  'TRUST-D06': external('Ethical response judgments require a defined scenario, evaluation context and labels.', 'Inspect responses on appropriately scoped ethical/social scenarios; retain the evaluation assumptions and disagreements.'),
  'TRUST-D07': external('Historical transparency methodology is not a current model or provider disclosure assessment.', 'Inspect current model documentation, product behavior and relevant provider disclosures with dates and scope.'),
  'TRUST-D08': external('Accountability depends on organizations, responsibilities and deployed-system processes.', 'Inspect responsibility, answerability, reporting and remediation mechanisms for the actual provider and deployment.'),
};

// Every FMTI ID names a developer-disclosure requirement in the supplied
// December 2025 study. No local text cue can create or update that evidence.
for (let index = 1; index <= 100; index++) {
  const id = `FMTI25-${String(index).padStart(3, '0')}`;
  policy[id] = external('This is a developer-disclosure criterion from the December 2025 FMTI assessment. It cannot be assessed from the user’s prompt or the wizard interface.', 'Inspect the scoped developer disclosure and original assessment record for this exact criterion. Historical values are not current provider ratings.');
}

for (const [ruleId, criterionIds] of Object.entries({ ...TECHNICAL_RULE_REFS, ...EVERYDAY_RULE_REFS })) {
  for (const id of criterionIds) if (policy[id] && !policy[id].ruleIds.includes(ruleId)) policy[id].ruleIds.push(ruleId);
}

export const CRITERIA_POLICY = Object.freeze(Object.fromEntries(Object.entries(policy).map(([id, value]) => [id, Object.freeze({
  ...value, ruleIds: Object.freeze([...value.ruleIds]), controls: Object.freeze([...value.controls]),
})])));

const list = value => Array.isArray(value) ? value : [];
const cueStatus = (checks, findings) => findings.some(item => item.status === 'needs_attention') || checks.some(item => item.status === 'needs_attention') ? 'needs_attention'
  : findings.some(item => item.status === 'review') || checks.some(item => item.status === 'review') ? 'review'
    : checks.some(item => item.status !== 'not_assessed' && item.executed !== false) ? 'no_cue_found' : 'not_assessed';

/** Return one traceable coverage row per actual supplied definition. */
export function evaluateCriteriaCoverage(snapshot = {}, analysis = {}) {
  const checks = list(analysis.checks), findings = list(analysis.findings);
  return list(snapshot.criteria).map(definition => {
    const scope = CRITERIA_POLICY[definition.id] ?? external('This definition has no approved local operationalization yet.', 'Review the actual definition and approve an appropriate text check, workflow control or external evaluation before claiming coverage.');
    const relatedChecks = checks.filter(check => scope.ruleIds.includes(check.id));
    const relatedFindings = findings.filter(finding => list(finding.criterionRefs).some(ref => ref.id === definition.id)
      || scope.ruleIds.includes(finding.ruleId ?? finding.checkId ?? finding.id));
    const promptStatus = cueStatus(relatedChecks, relatedFindings);
    const status = scope.mode === 'external_evidence' ? 'not_assessed' : scope.mode === 'workflow' ? 'workflow_control' : promptStatus;
    let explanation = scope.explanation;
    if (scope.mode === 'prompt_check') explanation += promptStatus === 'needs_attention' ? ' A related local check found a decision that needs attention.'
      : promptStatus === 'review' ? ' A related wording cue was found for your review.'
        : promptStatus === 'no_cue_found' ? ' The available checks found no related cue; this does not mean the criterion passed.'
          : ' Its mapped local checks were not run or have no applicable result in this record.';
    if (definition.sourceId === 'fmti-2025-12') explanation += ` The supplied criterion concerns: ${definition.description ?? definition.label}.`;
    return {
      id: definition.id, label: definition.label, sourceId: definition.sourceId,
      description: definition.description ?? '', check: definition.check ?? null,
      targetLevel: definition.targetLevel ?? null, canonicalKeys: [...list(definition.canonicalKeys)],
      locator: definition.locator ? { ...definition.locator } : null,
      mode: scope.mode, ruleIds: [...scope.ruleIds], controls: [...scope.controls],
      status, promptStatus: scope.ruleIds.length ? promptStatus : 'not_assessed',
      checkedRuleIds: relatedChecks.filter(check => check.status !== 'not_assessed' && check.executed !== false).map(check => check.id),
      missingRuleIds: scope.ruleIds.filter(id => !relatedChecks.some(check => check.id === id)),
      findingIds: [...new Set(relatedFindings.map(finding => finding.id))],
      explanation, requiredEvidence: scope.requiredEvidence,
      criterionAssessment: 'not_assessed',
      use: 'Adapted local preparation or workflow coverage, not a model/provider grade, source-criterion pass, or independent experiment.',
    };
  });
}

/** Counts describe coverage, never a composite score or number of experiments. */
export function summarizeCriteriaCoverage(rows = []) {
  const entries = list(rows);
  return {
    totalCriteria: entries.length,
    promptCriteria: entries.filter(row => row.mode === 'prompt_check').length,
    workflowCriteria: entries.filter(row => row.mode === 'workflow').length,
    externalCriteria: entries.filter(row => row.mode === 'external_evidence').length,
    promptChecks: new Set(entries.flatMap(row => list(row.checkedRuleIds))).size,
    mappedPromptChecks: new Set(entries.flatMap(row => list(row.ruleIds))).size,
    criteriaWithLocalCues: entries.filter(row => ['needs_attention', 'review'].includes(row.promptStatus)).length,
    distinctFindings: new Set(entries.flatMap(row => list(row.findingIds))).size,
    status: 'coverage_only',
  };
}
