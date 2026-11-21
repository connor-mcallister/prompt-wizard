import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGuidanceLevel, GUIDANCE_LEVELS, normalizeGuidanceLevel } from '../extension/ui/experience.js';
import { renderRefinementCard } from '../extension/ui/refinement.js';
import { RevisionSession } from '../extension/core/revision-session.js';

// Semantic DOM simulation only. Native disclosure events and layout require an
// installed-browser observation; these tests protect data and node ownership.
class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.events = {}; this.attributes = {}; this._text = ''; }
  append(...children) {
    for (const child of children) {
      if (child.parentElement) child.parentElement.children = child.parentElement.children.filter(item => item !== child);
      child.parentElement = this; this.children.push(child);
    }
  }
  addEventListener(name, listener) { (this.events[name] ??= []).push(listener); }
  dispatch(name, event = {}) { for (const listener of this.events[name] ?? []) listener(event); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  querySelectorAll(selector) {
    return descendants(this).filter(item => selector === 'details[data-guidance-detail]'
      ? item.tagName === 'DETAILS' && item.dataset.guidanceDetail != null : item.tagName === selector.toUpperCase());
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(_) { throw new Error('No prompt text may be parsed as HTML'); }
}
const descendants = root => root.children.flatMap(child => [child, ...descendants(child)]);
const document = { createElement: tag => new Element(tag) };
const makeDisclosure = () => {
  const detail = document.createElement('details'); detail.dataset.guidanceDetail = 'true'; detail.open = false;
  detail.append(document.createElement('summary')); return detail;
};

test('three guidance choices normalize to the simplest default without inferring experience', () => {
  assert.deepEqual(GUIDANCE_LEVELS.map(item => item.id), ['beginner', 'intermediate', 'experienced']);
  for (const value of [undefined, null, '', 'expert', {}, 3]) assert.equal(normalizeGuidanceLevel(value), 'beginner');
  assert.equal(normalizeGuidanceLevel(' Experienced '), 'experienced');
});

test('changing guidance preserves the exact answer editor, caret, help choice and usable preview', () => {
  const root = document.createElement('main'), session = new RevisionSession(), input = { prompt: 'Help me debug this Java function. Give hints only.' };
  const cardData = { id: 'question-context', kind: 'clarification', question: { id: 'context', prompt: 'What context matters?' },
    finding: { title: 'Add context', explanation: 'The context is missing. It affects the answer.', action: 'Add the context you want included.' }, relatedFindings: [{ id: 'context' }] };
  const card = renderRefinementCard(cardData, { document, createDetails: makeDisclosure,
    onAnswer: (question, answer) => session.setAnswer(question.id, question.prompt, answer) });
  const editor = card.querySelector('textarea'); editor.value = 'My class project\nKeep the supplied method names.'; editor.selectionStart = 3; editor.selectionEnd = 11;
  editor.dispatch('input');
  const help = document.createElement('select'); help.value = 'hints_only';
  root.append(card, help);
  session.generate(input); const before = session.capture();
  for (const level of ['experienced', 'beginner', 'intermediate', 'experienced']) applyGuidanceLevel(root, level);
  assert.equal(card.querySelector('textarea'), editor);
  assert.equal(editor.value, 'My class project\nKeep the supplied method names.');
  assert.deepEqual([editor.selectionStart, editor.selectionEnd], [3, 11]);
  assert.equal(help.value, 'hints_only'); assert.deepEqual(session.capture(), before);
  assert.equal(session.canUse(input), true); assert.equal(root.dataset.guidanceLevel, 'experienced');
});

test('experienced guidance opens untouched explanations and simpler levels can close them', () => {
  const root = document.createElement('main'), detail = makeDisclosure(); root.append(detail);
  applyGuidanceLevel(root, 'experienced'); assert.equal(detail.open, true); detail.dispatch('toggle');
  assert.notEqual(detail.dataset.guidanceTouched, 'true', 'A programmatic toggle must not impersonate a user choice');
  applyGuidanceLevel(root, 'beginner'); assert.equal(detail.open, false); detail.dispatch('toggle');
  assert.notEqual(detail.dataset.guidanceTouched, 'true');
  applyGuidanceLevel(root, 'experienced'); assert.equal(detail.open, true);
  assert.equal(detail.events.toggle.length, 1, 'Applying a level again must not accumulate disclosure listeners');
});

test('a person can open or close Why at any level without a later level change overriding it', () => {
  const root = document.createElement('main'), opened = makeDisclosure(), closed = makeDisclosure(); root.append(opened, closed);
  applyGuidanceLevel(root, 'experienced'); opened.dispatch('toggle'); closed.dispatch('toggle');
  closed.querySelector('summary').dispatch('click'); closed.open = false; closed.dispatch('toggle');
  applyGuidanceLevel(root, 'beginner'); opened.dispatch('toggle');
  opened.querySelector('summary').dispatch('keydown', { key: 'Enter' }); opened.open = true; opened.dispatch('toggle');
  for (const level of ['intermediate', 'experienced', 'beginner']) applyGuidanceLevel(root, level);
  assert.equal(opened.open, true); assert.equal(closed.open, false);
  assert.equal(opened.dataset.guidanceTouched, 'true'); assert.equal(closed.dataset.guidanceTouched, 'true');
});

test('new explanations receive the current level while earlier manual choices stay owned by the person', () => {
  const root = document.createElement('main'), earlier = makeDisclosure(); root.append(earlier);
  applyGuidanceLevel(root, 'experienced'); earlier.dispatch('toggle');
  earlier.querySelector('summary').dispatch('click'); earlier.open = false; earlier.dispatch('toggle');
  const added = makeDisclosure(); root.append(added);
  applyGuidanceLevel(root, 'experienced');
  assert.equal(earlier.open, false); assert.equal(added.open, true);
});
