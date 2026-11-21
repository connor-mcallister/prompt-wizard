import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPromptBuilder } from '../extension/ui/prompt-builder.js';
import { buildPromptDetails } from '../extension/core/prompt-builder.js';

// Semantic DOM simulation only; native keyboard, modal focus and layout need
// installed-browser observation. These checks protect editor and input state.
class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.dataset = {};
    this.events = {}; this.value = ''; this.hidden = false; this._text = '';
    this.classList = { toggle() {} };
  }
  append(...children) {
    for (const child of children) {
      if (child.parentElement) child.parentElement.children = child.parentElement.children.filter(item => item !== child);
      child.parentElement = this; this.children.push(child);
    }
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, callback) { this.events[name] = callback; }
  focus() { document.activeElement = this; }
  set innerHTML(_) { throw new Error('No prompt text should be interpreted as HTML'); }
}
const document = { createElement: tag => new Element(tag) };
const all = root => [root, ...root.children.flatMap(all)];
const byId = (root, id) => all(root).find(element => element.id === id);
const click = (root, id) => byId(root, id).events.click();
const suppliedFields = () => {
  const goalField = document.createElement('input'), contextField = document.createElement('textarea');
  goalField.id = 'revision-goal'; contextField.id = 'revision-context';
  return { goalField, contextField };
};

test('seven category buttons open one editor without adding or inventing a detail', () => {
  const updates = [], root = renderPromptBuilder({ document, ...suppliedFields(), onChange: state => updates.push(state) });
  const choices = all(root).filter(element => element.id?.startsWith('builder-choice-'));
  assert.equal(choices.length, 7);
  assert.ok(all(root).filter(element => element.id?.startsWith('builder-fields-')).every(region => region.hidden));
  assert.equal(all(root).filter(element => element.type === 'checkbox').length, 0);
  click(root, 'builder-choice-audience');
  assert.equal(byId(root, 'builder-fields-audience').hidden, false);
  assert.equal(document.activeElement, byId(root, 'builder-audience'));
  click(root, 'builder-choice-context');
  assert.equal(byId(root, 'builder-fields-audience').hidden, true);
  assert.equal(byId(root, 'builder-fields-context').hidden, false);
  assert.equal(document.activeElement, byId(root, 'revision-context'));
  assert.equal(updates.length, 0, 'Opening a category must not include its blank or retained value');
  assert.equal(byId(root, 'builder-add-context').disabled, true);
  click(root, 'builder-add-context');
  assert.equal(updates.length, 0, 'The action also guards empty content outside native button enforcement');
});

test('typing alone stays out of the prompt; explicit Add includes it and Remove retains its editor and text', () => {
  const updates = [], root = renderPromptBuilder({ document, ...suppliedFields(), onChange: state => updates.push(state) });
  click(root, 'builder-choice-audience');
  const editor = byId(root, 'builder-audience');
  editor.value = 'New class members\nKeep the technical terms and explain them.';
  editor.selectionStart = 4; editor.selectionEnd = 9; editor.selectionDirection = 'backward'; editor.oninput();
  assert.deepEqual(buildPromptDetails(updates.at(-1)).suggestions, []);
  assert.equal(byId(root, 'builder-add-audience').disabled, false);
  click(root, 'builder-add-audience');
  assert.equal(buildPromptDetails(updates.at(-1)).suggestions.length, 1);
  assert.equal(document.activeElement, editor, 'Hiding Add must leave focus on a visible editor');
  assert.equal(byId(root, 'builder-add-audience').hidden, true, 'Live edits must not imply an additional Update or Save step');
  assert.equal(byId(root, 'builder-status-audience').textContent, 'Added');
  assert.match(byId(root, 'builder-inclusion-audience').textContent, /next preview/);
  click(root, 'builder-choice-format'); click(root, 'builder-choice-audience');
  assert.equal(byId(root, 'builder-audience'), editor);
  assert.deepEqual([editor.selectionStart, editor.selectionEnd, editor.selectionDirection], [4, 9, 'backward']);
  click(root, 'builder-remove-audience');
  assert.deepEqual(buildPromptDetails(updates.at(-1)).suggestions, []);
  assert.equal(document.activeElement, byId(root, 'builder-add-audience'), 'Hiding Remove must leave a visible action focused');
  assert.equal(editor.value, 'New class members\nKeep the technical terms and explain them.');
  assert.equal(byId(root, 'builder-remove-audience').hidden, true);
  assert.equal(byId(root, 'builder-add-audience').hidden, false);
  assert.equal(byId(root, 'builder-inclusion-audience').textContent, 'Not added yet.');
});

test('clearing an added detail exposes its omission rather than continuing to imply inclusion', () => {
  const updates = [], root = renderPromptBuilder({ document, ...suppliedFields(), state: { selected: ['audience'], values: { audience: 'My classmates.' } }, onChange: state => updates.push(state) });
  const editor = byId(root, 'builder-audience');
  editor.value = ''; editor.oninput();
  assert.equal(byId(root, 'builder-status-audience').textContent, 'Needs detail');
  assert.equal(byId(root, 'builder-add-audience').disabled, true);
  assert.equal(byId(root, 'builder-add-audience').hidden, true);
  assert.equal(byId(root, 'builder-remove-audience').hidden, false);
  assert.deepEqual(buildPromptDetails(updates.at(-1)).suggestions, []);
  assert.doesNotMatch(byId(root, 'builder-inclusion-audience').textContent, /^Added/);
  editor.value = 'My latest classmates.'; editor.oninput();
  assert.equal(byId(root, 'builder-status-audience').textContent, 'Added');
  assert.ok(buildPromptDetails(updates.at(-1)).suggestions[0].text.includes(editor.value));
});

test('goal and context keep one supplied editor and a truthful destination label', () => {
  const fields = suppliedFields(), oldHome = document.createElement('div'); oldHome.append(fields.goalField, fields.contextField);
  const state = { selected: ['goal', 'context'], values: { goal: 'Draft a testing checklist.', context: 'For the class project.' } };
  const before = structuredClone(state), root = renderPromptBuilder({ document, state, ...fields });
  assert.equal(oldHome.children.length, 0);
  for (const [id, editor] of [['revision-goal', fields.goalField], ['revision-context', fields.contextField]]) {
    assert.equal(all(root).filter(element => element.id === id).length, 1);
    assert.equal(byId(root, id), editor);
    assert.equal(all(root).filter(element => element.tagName === 'LABEL' && element.htmlFor === id).length, 1);
  }
  assert.match(byId(root, 'builder-fields-goal').textContent, /Desired outcome/);
  assert.match(byId(root, 'builder-fields-context').textContent, /Context/);
  assert.equal(fields.goalField.value, state.values.goal); assert.equal(fields.contextField.value, state.values.context);
  assert.deepEqual(state, before);
});

test('a refreshed menu replaces reusable-field callbacks and preserves their latest staged value', () => {
  const fields = suppliedFields(), oldUpdates = [], newUpdates = [];
  renderPromptBuilder({ document, ...fields, onChange: state => oldUpdates.push(state) });
  const root = renderPromptBuilder({ document, ...fields, state: { selected: ['context'], values: { context: 'Saved session context.' } }, onChange: state => newUpdates.push(state) });
  fields.contextField.value = 'My latest context, not an older snapshot.'; fields.contextField.oninput();
  assert.equal(oldUpdates.length, 0); assert.equal(newUpdates.length, 1);
  assert.equal(newUpdates[0].values.context, fields.contextField.value);
  assert.equal(byId(root, 'revision-context'), fields.contextField);
  assert.equal(buildPromptDetails(newUpdates[0]).context, fields.contextField.value);
});

test('a format must be chosen before details are offered; custom format needs text before Add', () => {
  const updates = [], root = renderPromptBuilder({ document, ...suppliedFields(), onChange: state => updates.push(state) });
  click(root, 'builder-choice-format');
  const format = byId(root, 'builder-format'), detail = byId(root, 'builder-format-detail');
  assert.equal(format.children.length, 7); assert.equal(format.value, '');
  assert.equal(byId(root, 'builder-format-details').hidden, true);
  assert.equal(byId(root, 'builder-add-format').disabled, true);
  assert.match(byId(root, 'builder-fields-format').textContent, /Choose a format first/);
  format.value = 'custom'; format.events.change();
  assert.equal(byId(root, 'builder-format-details').hidden, false);
  assert.equal(byId(root, 'builder-add-format').disabled, true);
  assert.equal(all(root).find(element => element.tagName === 'LABEL' && element.htmlFor === detail.id).textContent, 'Describe your format');
  detail.value = 'One row per alternative, with a short reason.'; detail.oninput();
  assert.deepEqual(buildPromptDetails(updates.at(-1)).suggestions, []);
  click(root, 'builder-add-format');
  assert.ok(buildPromptDetails(updates.at(-1)).suggestions[0].text.includes(detail.value));
  format.value = 'table'; format.events.change();
  assert.equal(byId(root, 'builder-status-format').textContent, 'Added');
  assert.match(buildPromptDetails(updates.at(-1)).suggestions[0].text, /table/i);
});

test('examples remain placeholders and no menu action can include empty example text', () => {
  const updates = [], root = renderPromptBuilder({ document, ...suppliedFields(), onChange: state => updates.push(state) });
  const editors = all(root).filter(element => ['INPUT', 'TEXTAREA'].includes(element.tagName));
  assert.ok(editors.some(editor => editor.placeholder.length > 0));
  assert.ok(editors.every(editor => editor.value === ''));
  for (const id of ['goal', 'context', 'audience', 'constraints', 'success', 'evidence']) { click(root, `builder-choice-${id}`); click(root, `builder-add-${id}`); }
  assert.equal(updates.length, 0);
});
