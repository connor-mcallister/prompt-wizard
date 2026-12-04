/**
 * Optional local task classifier. It only SUGGESTS a task label after a deliberate Review.
 * It never changes the review, the help boundary, the preview or the user's wording.
 * The embedding function is injected, so this logic has no I/O and works with any
 * sentence-embedding model (or a test double). If it cannot decide it abstains.
 */
import { TASK_EXAMPLES } from './task-examples.js';

export const CLASSIFIER_VERSION = 'embedding-nearest-example-0.1';

/** Provisional, uncalibrated. Choose real values from tools/evaluate_classifier.mjs output. */
export const DEFAULT_POLICY = Object.freeze({ minScore: 0.45, minMargin: 0.03, topK: 2, maxChars: 1200 });

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const mean = values => values.reduce((sum, v) => sum + v, 0) / (values.length || 1);

/** Use the request's opening text only; long pasted code or articles should not decide the task. */
export function classifierText(prompt, maxChars = DEFAULT_POLICY.maxChars) {
  return String(prompt ?? '').replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxChars);
}

/**
 * @param {{embed:(text:string)=>Promise<ArrayLike<number>>, examples?:Record<string,string[]>, policy?:object}} options
 */
export function createTaskClassifier({ embed, examples = TASK_EXAMPLES, policy = {} } = {}) {
  if (typeof embed !== 'function') throw new Error('An embed function is required.');
  const rules = { ...DEFAULT_POLICY, ...policy };
  let index = null;

  async function load() {
    if (index) return index;
    const built = [];
    for (const [taskId, texts] of Object.entries(examples)) {
      const vectors = [];
      for (const text of texts) vectors.push(Array.from(await embed(text)));
      built.push({ taskId, vectors });
    }
    index = built;
    return index;
  }

  /** Returns every task's score so evaluation can inspect thresholds; decision is separate. */
  async function scores(prompt) {
    const text = classifierText(prompt, rules.maxChars);
    if (!text) return { text, ranked: [] };
    const tasks = await load();
    const query = Array.from(await embed(text));
    const ranked = tasks.map(({ taskId, vectors }) => {
      const sims = vectors.map(v => cosine(query, v)).sort((a, b) => b - a);
      return { taskId, score: mean(sims.slice(0, rules.topK)) };
    }).sort((a, b) => b.score - a.score);
    return { text, ranked };
  }

  async function classify(prompt) {
    const { text, ranked } = await scores(prompt);
    if (!text) return { status: 'abstain', reason: 'empty', version: CLASSIFIER_VERSION, ranked };
    const [best, second] = ranked;
    const margin = best.score - (second?.score ?? 0);
    if (best.score < rules.minScore) return { status: 'abstain', reason: 'low_similarity', score: best.score, margin, version: CLASSIFIER_VERSION, ranked };
    if (margin < rules.minMargin) return { status: 'abstain', reason: 'ambiguous', score: best.score, margin, runnerUp: second.taskId, version: CLASSIFIER_VERSION, ranked };
    return { status: 'suggestion', taskId: best.taskId, score: best.score, margin, runnerUp: second?.taskId ?? null, version: CLASSIFIER_VERSION, ranked };
  }

  return { classify, scores, policy: rules };
}

/**
 * Decide whether to show the person a suggestion next to the rules' reading.
 * The rules remain authoritative; this only surfaces a different, correctable label.
 */
export function planSuggestion(interpretation, classification, taskLabels = {}) {
  if (!classification || classification.status !== 'suggestion') return { show: false, reason: classification?.reason ?? 'no_classification' };
  if (interpretation?.corrected) return { show: false, reason: 'user_already_chose' };
  if (classification.taskId === interpretation?.taskId) return { show: false, reason: 'agrees_with_rules' };
  const fromRules = interpretation?.taskId ?? 'general';
  return {
    show: true, taskId: classification.taskId,
    label: taskLabels[classification.taskId] ?? classification.taskId,
    rulesTaskId: fromRules, rulesLabel: taskLabels[fromRules] ?? fromRules,
    rulesFoundNoCue: fromRules === 'general',
    version: classification.version,
  };
}
