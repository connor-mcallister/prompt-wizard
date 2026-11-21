import test from 'node:test';
import assert from 'node:assert/strict';
import { createToolsDialog } from '../extension/ui/tools.js';

// Semantic dialog simulation only. Native focus trapping, Escape dispatch,
// screen-reader announcements and layout still require installed observation.
class Element {
  constructor(tag, document) {
    this.tagName = tag.toUpperCase(); this.document = document; this.children = [];
    this.dataset = {}; this.events = new Map(); this.attributes = new Map();
    this.hidden = false; this.disabled = false; this.isConnected = true; this._text = '';
  }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  addEventListener(type, fn) { const listeners = this.events.get(type) ?? []; listeners.push(fn); this.events.set(type, listeners); }
  dispatch(type) { for (const fn of this.events.get(type) ?? []) fn({ type, target: this }); }
  contains(element) { return element === this || this.children.some(child => child.contains(element)); }
  querySelectorAll(tag) { return this.children.flatMap(child => [...(child.tagName === tag.toUpperCase() ? [child] : []), ...child.querySelectorAll(tag)]); }
  querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
  focus(options) { this.document.activeElement = this; this.focusCalls = (this.focusCalls ?? 0) + 1; this.focusOptions = options; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  getAttribute(key) { return this.attributes.get(key) ?? null; }
}

class Dialog extends Element {
  constructor(document) { super('dialog', document); this.open = false; this.shown = 0; this.closed = 0; this.queued = []; }
  showModal() { this.open = true; this.shown++; }
  close() { this.open = false; this.closed++; this.queued.push(() => this.dispatch('close')); }
  flushClose() { this.queued.shift()?.(); }
}

function fixture() {
  const document = { activeElement: null };
  const make = tag => new Element(tag, document);
  const dialog = new Dialog(document), menu = make('div'), title = make('h2'), back = make('button'), closeButton = make('button');
  const opener = make('button'), fallback = make('h2');
  const panes = ['details', 'instructions', 'models'].map(id => { const pane = make('section'); pane.dataset.toolPane = id; return pane; });
  const buttons = panes.map((pane, index) => {
    const button = make('button'), label = make('strong'), description = make('span');
    button.dataset.tool = pane.dataset.toolPane; label.textContent = ['Add prompt details', 'Suggested instructions', 'Compare models'][index];
    description.textContent = 'A short explanation'; button.append(label, description); menu.append(button); return button;
  });
  const categoryButton = make('button'), editor = make('textarea');
  editor.value = 'Keep my exact unsaved detail.'; editor.selectionStart = 4; editor.selectionEnd = 10;
  panes[0].append(categoryButton, editor);
  dialog.append(menu, title, back, closeButton, ...panes);
  const tools = createToolsDialog({ dialog, menu, title, back, closeButton, panes, buttons, returnFallback: () => fallback, document });
  return { tools, document, dialog, menu, title, back, closeButton, panes, buttons, opener, fallback, categoryButton, editor };
}

test('Optional tools opens one menu and switches panes without reopening the native dialog', () => {
  const f = fixture();
  f.document.activeElement = f.opener;
  assert.equal(f.tools.open(), true);
  assert.equal(f.dialog.shown, 1); assert.equal(f.dialog.open, true);
  assert.equal(f.menu.hidden, false); assert.equal(f.back.hidden, true);
  assert.ok(f.panes.every(pane => pane.hidden));
  assert.equal(f.title.textContent, 'Optional tools'); assert.equal(f.document.activeElement, f.buttons[0]);
  f.buttons[1].dispatch('click');
  assert.deepEqual(f.panes.map(pane => pane.hidden), [true, false, true]);
  assert.equal(f.title.textContent, 'Suggested instructions');
  assert.equal(f.document.activeElement, f.panes[1]); assert.equal(f.panes[1].tabIndex, -1);
  f.tools.open('details');
  assert.equal(f.dialog.shown, 1, 'Changing tools must not call showModal on an open dialog');
  assert.equal(f.document.activeElement, f.categoryButton);
  f.back.dispatch('click');
  assert.equal(f.menu.hidden, false); assert.equal(f.document.activeElement, f.buttons[0]);
});

test('closing with Done or a native close/Escape preserves editor identity, draft text and selection', () => {
  const f = fixture(), originalEditor = f.editor;
  f.tools.open('details', f.opener);
  f.editor.value = 'A newer draft that is not applied.'; f.editor.selectionStart = 2; f.editor.selectionEnd = 8;
  f.closeButton.dispatch('click'); f.dialog.flushClose();
  assert.equal(f.document.activeElement, f.opener);
  f.tools.open('details', f.opener);
  assert.equal(f.panes[0].children[1], originalEditor);
  assert.equal(f.editor.value, 'A newer draft that is not applied.');
  assert.deepEqual([f.editor.selectionStart, f.editor.selectionEnd], [2, 8]);
  f.dialog.close(); f.dialog.flushClose(); // Native Escape reaches the close event.
  assert.equal(f.document.activeElement, f.opener);
  assert.equal(f.editor.value, 'A newer draft that is not applied.');
});

test('closing returns to a visible connected opener and falls back when that control disappears', () => {
  const f = fixture();
  f.tools.open('instructions', f.opener); f.opener.isConnected = false;
  f.tools.close(); f.dialog.flushClose(); assert.equal(f.document.activeElement, f.fallback);
  f.opener.isConnected = true;
  const hiddenParent = new Element('div', f.document); hiddenParent.hidden = true; hiddenParent.append(f.opener);
  f.tools.open('instructions', f.opener); f.tools.close(); f.dialog.flushClose();
  assert.equal(f.document.activeElement, f.fallback);
});

test('close(false) does not steal focus after a deliberate route change, including queued close events', () => {
  const f = fixture(), routeTarget = new Element('h2', f.document);
  f.tools.open('details', f.opener);
  assert.equal(f.tools.close(false), true); routeTarget.focus(); f.dialog.flushClose();
  assert.equal(f.document.activeElement, routeTarget);
  assert.equal(f.tools.close(false), false);
  f.tools.open('instructions', f.opener); f.tools.close();
  f.tools.open('details', routeTarget); f.dialog.flushClose();
  assert.equal(f.dialog.open, true);
  assert.equal(f.document.activeElement, f.categoryButton, 'An older close event must not move focus out of a newly opened tools view');
  f.tools.close();
  f.tools.open('instructions', f.opener); f.tools.close(false); routeTarget.focus();
  f.dialog.flushClose(); f.dialog.flushClose();
  assert.equal(f.document.activeElement, routeTarget, 'An older open/close cycle cannot override a later close(false) route');
});

test('disabled or unknown tools cannot open or replace a pane, and menu focus skips disabled choices', () => {
  const f = fixture(); f.buttons[0].disabled = true;
  assert.equal(f.tools.open('details', f.opener), false); assert.equal(f.dialog.shown, 0);
  assert.equal(f.tools.open('unknown', f.opener), false); assert.equal(f.dialog.open, false);
  f.tools.open(null, f.opener); assert.equal(f.document.activeElement, f.buttons[1]);
  f.buttons[1].dispatch('click');
  const title = f.title.textContent;
  assert.equal(f.tools.select('details'), false); f.buttons[0].dispatch('click');
  assert.equal(f.title.textContent, title); assert.deepEqual(f.panes.map(pane => pane.hidden), [true, false, true]);
  f.buttons[2].setAttribute('aria-disabled', 'true');
  assert.equal(f.tools.open('models'), false);
});

test('an opener inside the dialog never becomes the return target and a hidden fallback receives no focus', () => {
  const f = fixture(); f.fallback.hidden = true;
  f.document.activeElement = f.categoryButton;
  f.tools.open('details', f.categoryButton);
  f.tools.close(); f.dialog.flushClose();
  assert.equal(f.opener.focusCalls, undefined); assert.equal(f.fallback.focusCalls, undefined);
  assert.equal(f.editor.value, 'Keep my exact unsaved detail.');
});
