import test from 'node:test';
import assert from 'node:assert/strict';
import { showGuidedPoint, revealAndFocus } from '../extension/ui/guided.js';
import { renderRefinementCard } from '../extension/ui/refinement.js';

// Semantic DOM simulation only. This does not execute a browser or establish
// native keyboard, IME, selection, focus visibility or layout behavior.
class Element {
  constructor(tag, document) {
    this.tagName = tag.toUpperCase(); this.document = document;
    this.children = []; this.dataset = {}; this.attributes = {}; this.events = {};
    this.className = ''; this._text = ''; this.value = ''; this.hidden = false;
    this.classList = { toggle: (name, enabled) => {
      const names = new Set(this.className.split(/\s+/).filter(Boolean));
      if (enabled) names.add(name); else names.delete(name);
      this.className = [...names].join(' ');
    } };
  }
  append(...children) {
    for (const child of children) {
      if (child.parentElement) child.parentElement.children = child.parentElement.children.filter(item => item !== child);
      child.parentElement = this; this.children.push(child);
    }
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, callback) { this.events[name] = callback; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  querySelector(selector) {
    const names = selector.split(',').map(name => name.trim().toUpperCase());
    return descendants(this).find(child => names.includes(child.tagName)) ?? null;
  }
  focus(options) { this.document.activeElement = this; this.focusOptions = options; }
  scrollIntoView(options) { this.scrollOptions = options; }
  set innerHTML(_) { throw new Error('Drafts must not be parsed as HTML'); }
}
const descendants = node => node.children.flatMap(child => [child, ...descendants(child)]);
const editorOf = node => node.querySelector('textarea, select');
const question = id => ({ id: `question-${id}`, kind: 'clarification', question: { id, prompt: `What matters for ${id}?` }, relatedFindings: [] });

function fixture(cards, options = {}) {
  const document = { activeElement: null, createElement: tag => new Element(tag, document) };
  const container = document.createElement('div'), retained = document.createElement('div');
  const elements = new Map();
  for (const card of cards) {
    const element = renderRefinementCard(card, { document, ...options });
    elements.set(card.id, element);
    (card.kind === 'answer' ? retained : container).append(element);
  }
  const controls = {
    cards, container, counter: document.createElement('p'), previous: document.createElement('button'),
    next: document.createElement('button'), build: document.createElement('button'),
  };
  controls.build.className = 'primary';
  return { document, container, retained, elements, controls, show: (currentId, focus = true) => showGuidedPoint({ ...controls, currentId, focus }) };
}

test('moving forward and back keeps each exact editor, typed text and selection without staging more answers', () => {
  const first = question('audience'), second = question('outcome'), staged = [];
  const flow = fixture([first, second], { onAnswer: (item, value) => staged.push({ id: item.id, value }) });
  const firstElement = flow.elements.get(first.id), firstEditor = editorOf(firstElement);
  const secondEditor = editorOf(flow.elements.get(second.id));
  flow.show(first.id);
  firstEditor.value = 'First-time users\nKeep “my voice” and factual claims.';
  firstEditor.selectionStart = 4; firstEditor.selectionEnd = 12; firstEditor.selectionDirection = 'backward';
  firstEditor.events.input();
  flow.show(second.id);
  assert.equal(firstElement.hidden, true);
  assert.equal(flow.document.activeElement, secondEditor);
  secondEditor.value = 'A checklist that I can finish before class.';
  secondEditor.selectionStart = secondEditor.selectionEnd = 17;
  secondEditor.events.input();
  flow.show(first.id);
  assert.equal(editorOf(firstElement), firstEditor, 'Back must reveal the existing editor, not replace it');
  assert.equal(firstEditor.value, 'First-time users\nKeep “my voice” and factual claims.');
  assert.deepEqual([firstEditor.selectionStart, firstEditor.selectionEnd, firstEditor.selectionDirection], [4, 12, 'backward']);
  assert.equal(flow.document.activeElement, firstEditor);
  assert.deepEqual(firstEditor.focusOptions, { preventScroll: true });
  flow.show(second.id);
  assert.equal(secondEditor.value, 'A checklist that I can finish before class.');
  assert.deepEqual([secondEditor.selectionStart, secondEditor.selectionEnd], [17, 17]);
  assert.equal(staged.length, 2, 'Navigation must not submit, erase or invent answers');
  assert.equal(flow.container.children.length, 2);
});

test('a retained answer stays in its one editable home and is not counted as another open point', () => {
  const active = question('success'), retained = { ...question('task'), kind: 'answer', answer: { answer: 'Draft a testing checklist.' } };
  const flow = fixture([retained, active]);
  const retainedElement = flow.elements.get(retained.id), retainedEditor = editorOf(retainedElement);
  const state = flow.show(active.id);
  assert.equal(state.count, 1);
  assert.equal(flow.controls.counter.textContent, 'Point 1 of 1');
  assert.equal(flow.retained.children[0], retainedElement);
  assert.equal(retainedElement.parentElement, flow.retained);
  assert.equal(editorOf(retainedElement), retainedEditor);
  assert.equal(retainedEditor.value, 'Draft a testing checklist.');
  assert.equal(flow.container.children.length, 1);
});

test('with no open points, navigation reaches Build without treating retained answers as missing work', () => {
  const retained = { ...question('task'), kind: 'answer', answer: { answer: 'Explain photosynthesis.' } };
  const flow = fixture([retained]);
  const state = flow.show(null);
  assert.equal(state.count, 0);
  assert.equal(flow.document.activeElement, flow.controls.build);
  assert.equal(flow.controls.previous.hidden, true);
  assert.equal(flow.controls.previous.disabled, true);
  assert.equal(flow.controls.next.hidden, true);
  assert.match(flow.controls.build.className, /\bprimary\b/);
  assert.doesNotMatch(flow.controls.counter.textContent, /complete|verified|safe|passed/i);
  assert.equal(editorOf(flow.retained.children[0]).value, 'Explain photosynthesis.');
});

test('one open point keeps its editor focused and exposes Build without an empty Next step', () => {
  const item = question('resources'), flow = fixture([item]);
  const state = flow.show('a-point-that-disappeared-after-recheck');
  assert.equal(state.currentId, item.id);
  assert.equal(flow.document.activeElement, editorOf(flow.elements.get(item.id)));
  assert.equal(flow.controls.previous.hidden, true);
  assert.equal(flow.controls.next.hidden, true);
  assert.match(flow.controls.build.className, /\bprimary\b/);
  assert.equal(flow.controls.counter.textContent, 'Point 1 of 1');
});

test('a point with no answer field can receive focus and does not invent an editor', () => {
  const item = { id: 'finding-length-conflict', kind: 'advisory', question: null, relatedFindings: [], finding: { title: 'Choose one length limit', explanation: 'The upper and lower limits conflict.', action: 'Edit one limit in your draft.' } };
  const flow = fixture([item]);
  flow.show(item.id);
  const element = flow.elements.get(item.id);
  assert.equal(editorOf(element), null);
  assert.equal(flow.document.activeElement, element);
  assert.equal(element.tabIndex, -1);
  assert.match(element.textContent, /Edit one limit/);
});

test('navigating a help decision preserves the sole real selector and its selected boundary', () => {
  const helperDocument = { activeElement: null, createElement: tag => new Element(tag, helperDocument) };
  const holder = helperDocument.createElement('div'), selector = helperDocument.createElement('select');
  selector.id = 'help-level'; selector.value = 'hints_only'; holder.append(selector);
  const decision = { id: 'question-help-boundary', kind: 'decision', question: { id: 'help-boundary', prompt: 'Choose the intended help.' }, relatedFindings: [], finding: { title: 'Choose the help boundary' } };
  const other = question('environment');
  const flow = fixture([decision, other], { helpLevelField: holder });
  // The shared selector is supplied by the parent page; reflect that owner in
  // the simulated focus target without creating a second selector.
  selector.document = flow.document;
  flow.show(decision.id);
  assert.equal(flow.document.activeElement, selector);
  selector.value = 'diagnosis_only';
  flow.show(other.id); flow.show(decision.id);
  assert.equal(editorOf(flow.elements.get(decision.id)), selector);
  assert.equal(selector.value, 'diagnosis_only');
  assert.equal(descendants(flow.container).filter(element => element.tagName === 'SELECT').length, 1);
  assert.equal(selector.parentElement, holder);
  assert.equal(flow.document.activeElement, selector);
});

test('recovery reopens the collapsed draft or nested answer without changing its text or other disclosures', () => {
  const flow = fixture([]), doc = flow.document;
  const outer = doc.createElement('details'), inner = doc.createElement('details'), unrelated = doc.createElement('details');
  const editor = doc.createElement('textarea');
  outer.open = inner.open = unrelated.open = false;
  editor.value = 'Keep this exact edited request.'; editor.selectionStart = 5; editor.selectionEnd = 9;
  outer.append(inner, unrelated); inner.append(editor);
  revealAndFocus(editor, 'auto');
  assert.equal(outer.open, true); assert.equal(inner.open, true); assert.equal(unrelated.open, false);
  assert.equal(flow.document.activeElement, editor);
  assert.equal(editor.value, 'Keep this exact edited request.');
  assert.deepEqual([editor.selectionStart, editor.selectionEnd], [5, 9]);
  assert.deepEqual(editor.scrollOptions, { behavior: 'auto', block: 'start' });
});

test('beginner navigation focuses the conflict action instead of the compact view’s hidden help selector', () => {
  const doc = { activeElement: null, createElement: tag => new Element(tag, doc) };
  const holder = doc.createElement('div'), selector = doc.createElement('select'); selector.id = 'help-level'; selector.value = 'hints_only'; holder.append(selector);
  const card = { id: 'question-help-boundary', kind: 'decision', question: { id: 'help-boundary' }, finding: { id: 'help-boundary-conflict', title: 'Choose the help you want', explanation: 'The two instructions conflict.' }, relatedFindings: [] };
  const flow = fixture([card], { helpLevelField: holder, onShowProblem() {}, onResolve() {} });
  const firstAction = flow.elements.get(card.id).querySelector('button');
  firstAction.document = flow.document;
  showGuidedPoint({ ...flow.controls, currentId: card.id, focus: true, guidanceLevel: 'beginner' });
  assert.equal(flow.document.activeElement, firstAction);
  assert.equal(firstAction.textContent, 'Show the problem');
  assert.equal(selector.value, 'hints_only');
});
