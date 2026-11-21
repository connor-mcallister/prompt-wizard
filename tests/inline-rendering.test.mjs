import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildRefinementView } from '../extension/core/refinement-view.js';
import { renderRefinementCard } from '../extension/ui/refinement.js';
import { review } from '../extension/core/review.js';
import { RevisionSession } from '../extension/core/revision-session.js';

// Semantic DOM simulation only; this does not execute a browser or test layout.
class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attributes = {}; this.events = {}; this._text = ''; }
  append(...children) { for (const child of children) { if (child.parentElement) child.parentElement.children = child.parentElement.children.filter(node => node !== child); child.parentElement = this; this.children.push(child); } }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, callback) { this.events[name] = callback; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(_) { throw new Error('Prompt text must not be interpreted as HTML'); }
}
const document = { createElement: tag => new Element(tag) };
const all = node => [node, ...node.children.flatMap(all)];
const tags = (node, tag) => all(node).filter(child => child.tagName === tag.toUpperCase());
const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));

test('the actual flagged card owns its only editor, and typing stages an answer without replacing the control', () => {
  const result = review({ prompt: 'help' }, snapshot), session = new RevisionSession();
  const view = buildRefinementView({ analysis: result.analysis, questions: result.questions, answers: [] });
  const card = renderRefinementCard(view.primaryCards[0], { document, onAnswer: (question, value) => session.setAnswer(question.id, question.prompt, value, question.answerRole) });
  assert.match(card.textContent, /Say what.*help.*should do/);
  assert.equal(tags(card, 'textarea').length, 1);
  const editor = tags(card, 'textarea')[0], label = tags(card, 'label')[0];
  assert.equal(label.htmlFor, editor.id);
  assert.equal(editor.id, 'question-task');
  const value = 'Draft three ways to test whether local prompt checks catch missing context.';
  editor.value = value; editor.events.input();
  assert.equal(tags(card, 'textarea')[0], editor, 'A keystroke must retain the same editor and its native caret/IME state');
  assert.equal(session.getAnswers()[0].answer, value);
  assert.equal(session.getAnswers()[0].answerRole, 'task');
  const clarified = review({ prompt: 'help', analysisInput: { answers: session.getAnswers() } }, snapshot);
  const nextView = buildRefinementView({ analysis: clarified.analysis, questions: clarified.questions, answers: session.getAnswers() });
  const retained = nextView.cards.filter(item => item.question?.id === 'task');
  assert.equal(retained.length, 1);
  const saved = renderRefinementCard(retained[0], { document });
  assert.equal(saved.tagName, 'DETAILS');
  assert.equal(saved.open, undefined, 'Retained details start collapsed');
  assert.equal(tags(saved, 'textarea').length, 1);
  assert.equal(tags(saved, 'textarea')[0].value, value);
});

test('the same help-choice control is mounted into a decision card without copying or resetting it', () => {
  const selector = document.createElement('select'); selector.id = 'help-level'; selector.value = 'hints_only';
  const holder = document.createElement('div'); holder.append(selector);
  const item = { id: 'question-help-boundary', kind: 'decision', question: { id: 'help-boundary', prompt: 'Choose the intended help.' }, relatedFindings: [], finding: { title: 'Choose how much help you want', explanation: 'The instructions conflict.' } };
  const card = renderRefinementCard(item, { document, helpLevelField: holder });
  assert.equal(tags(card, 'select').length, 1);
  assert.equal(tags(card, 'select')[0], selector);
  assert.equal(selector.value, 'hints_only');
  assert.equal(tags(card, 'textarea').length, 0);
});

test('conflict actions explain or route a decision without editing the prompt or selecting a help level', () => {
  const selector = document.createElement('select'); selector.value = 'unspecified';
  const holder = document.createElement('div'); holder.append(selector);
  const item = { id: 'question-help-boundary', kind: 'decision', question: { id: 'help-boundary', prompt: 'Which help should the prompt request?' },
    finding: { id: 'help-boundary-conflict', title: 'Choose the help boundary', explanation: 'The instructions conflict. Choose which request to keep.', action: 'Choose the intended help level.',
      evidence: [{ text: 'Give hints only.' }, { text: 'Also provide corrected code.' }] }, relatedFindings: [] };
  const before = structuredClone(item), shown = [], resolved = [];
  const card = renderRefinementCard(item, { document, helpLevelField: holder, onShowProblem: value => shown.push(value), onResolve: value => resolved.push(value) });
  const show = tags(card, 'button').find(button => button.textContent === 'Show the problem');
  const resolve = tags(card, 'button').find(button => button.textContent === 'Help me resolve it');
  assert.ok(show); assert.ok(resolve);
  show.events.click(); resolve.events.click();
  assert.equal(shown[0], item); assert.equal(resolved[0], item);
  assert.equal(selector.value, 'unspecified'); assert.deepEqual(item, before);
  assert.equal(tags(card, 'select').length, 1, 'Resolving a conflict uses the sole help selector');
  assert.ok(all(card).some(element => element.className?.includes('guidance-essential') && element.textContent.includes('instructions conflict')));
});

test('guidance depth exposes recorded evidence through text only and keeps Why available at every level', () => {
  const item = { id: 'question-context', kind: 'clarification', question: { id: 'context', prompt: 'What context matters?' },
    finding: { id: 'context', title: 'Add context', explanation: 'The context is missing. A more specific request can use it.', action: 'Name the relevant context.',
      evidence: [{ text: '[redacted value]', matchText: 'private-token-123', redacted: true }] }, relatedFindings: [{ id: 'context' }] };
  const card = renderRefinementCard(item, { document, createDetails: () => { const details = document.createElement('details'); details.append(Object.assign(document.createElement('summary'), { textContent: 'Why this point?' })); return details; } });
  assert.ok(tags(card, 'blockquote')[0].textContent.includes('[redacted value]'));
  assert.ok(!card.textContent.includes('private-token-123'));
  assert.ok(all(card).some(element => element.className?.includes('guidance-intermediate')));
  assert.ok(all(card).some(element => element.className?.includes('guidance-experienced') && element.textContent.includes('more specific')));
  const detail = tags(card, 'details')[0]; assert.equal(detail.dataset.guidanceDetail, 'true');
  assert.equal(tags(detail, 'summary')[0].textContent, 'Why this point?');
  assert.equal(tags(card, 'textarea').length, 1);
});

test('a task-specific example guides the field without becoming a supplied fact or overwriting an answer', () => {
  const session = new RevisionSession(), input = { prompt: 'Plan a weekend camping trip.' };
  const sample = 'Two people, one night, a $120 budget, and no car.';
  const question = { id: 'plan-resources', prompt: 'What time, budget or resources constrain this plan?', answerRole: 'context', example: sample };
  const item = { id: 'question-plan-resources', kind: 'clarification', question, relatedFindings: [], finding: { title: 'Name the planning constraints', explanation: 'The plan depends on the resources available.' } };
  const options = { document, onAnswer: (q, value) => session.setAnswer(q.id, q.prompt, value, q.answerRole) };
  const card = renderRefinementCard(item, options), editor = tags(card, 'textarea')[0];
  assert.equal(editor.placeholder, `For example: ${sample}`);
  assert.equal(editor.value, '');
  assert.deepEqual(session.getAnswers(), []);
  assert.ok(!session.generate(input).text.includes(sample), 'Illustrative placeholder text must never enter the proposal');
  const answer = 'Three people, two nights, and access to a family tent.';
  editor.value = answer; editor.events.input();
  assert.ok(session.generate(input).text.includes(answer));
  assert.ok(!session.candidate.text.includes(sample));
  const retained = renderRefinementCard({ ...item, kind: 'answer', answer: session.getAnswers()[0] }, options);
  assert.equal(tags(retained, 'textarea')[0].value, answer);
  assert.equal(tags(retained, 'textarea').length, 1);
  const prefixed = renderRefinementCard({ ...item, question: { ...question, example: `For example: ${sample}` } }, options);
  assert.equal(tags(prefixed, 'textarea')[0].placeholder, `For example: ${sample}`, 'A curated example prefix is not repeated');
});

test('an understood request does not receive a redundant legacy task or generic context form', () => {
  for (const prompt of ['I would like help coming up with a new idea for how to test the prompt wizard', 'Explain photosynthesis.']) {
    const result = review({ prompt }, snapshot);
    assert.ok(!result.questions.some(question => ['task', 'context'].includes(question.id)), prompt);
    const plan = buildRefinementView({ analysis: result.analysis, questions: result.questions });
    assert.ok(!plan.cards.some(card => ['task', 'context'].includes(card.question?.id)), prompt);
  }
  const vague = review({ prompt: 'help' }, snapshot);
  assert.equal(vague.questions.find(question => question.id === 'task')?.requiredForReadiness, true);
});

test('skip and retained-answer removal use distinct actions and supporting text stays optional', () => {
  let skipped = 0, removed = 0;
  const item = { id: 'question-context', kind: 'clarification', question: { id: 'context', prompt: 'Which context matters?' }, relatedFindings: [{ id: 'context' }] };
  const options = { document, onSkip: () => skipped++, onRemove: () => removed++, createDetails: () => { const details = document.createElement('details'); details.append(Object.assign(document.createElement('summary'), { textContent: 'Why this point?' })); return details; } };
  const active = renderRefinementCard(item, options);
  tags(active, 'button')[0].events.click();
  assert.equal(skipped, 1); assert.equal(removed, 0);
  assert.equal(tags(active, 'details')[0].open, undefined);
  const retained = renderRefinementCard({ ...item, kind: 'answer', answer: { answer: 'A supplied constraint.' } }, options);
  tags(retained, 'button')[0].events.click();
  assert.equal(removed, 1);
});

test('the simplified page has one build action and secondary material in an unopened tools dialog', async () => {
  const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
  assert.equal([...html.matchAll(/id="generate-revision"/g)].length, 1);
  assert.match(html, /id="generate-revision"[^>]*>Build revised prompt/);
  for (const oldId of ['questions', 'questions-more', 'answer-summary', 'analysis-findings', 'analysis-readiness']) assert.ok(!html.includes(`id="${oldId}"`), `${oldId} would duplicate the issue-to-answer flow`);
  const dialog = html.match(/<dialog[^>]*id="optional-tools-dialog"[^>]*>/)?.[0];
  assert.ok(dialog); assert.doesNotMatch(dialog, /\sopen(?:\s|=|>)/);
  for (const id of ['preferences-panel', 'extra-options', 'review-details', 'model-options', 'evidence-options']) assert.ok(html.indexOf(`id="${id}"`) > html.indexOf('id="optional-tools-dialog"'), `${id} belongs inside optional tools`);
  assert.match(script, /event\.preventDefault\(\); goTo\(link\.getAttribute\('href'\)\.slice\(1\)\)/);
  assert.match(script, /showPoint\(currentPointId, true\)/, 'Removal must focus the current visible point or Build, not a collapsed retained detail');
});
