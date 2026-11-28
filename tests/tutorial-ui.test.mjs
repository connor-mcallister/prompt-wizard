import test from 'node:test';
import assert from 'node:assert/strict';
import { createTutorial } from '../extension/ui/tutorial.js';
import { TUTORIAL_STEPS } from '../extension/core/tutorial.js';

// Semantic controller fixtures only. Native Chrome top-layer layout, zoom,
// focus trapping and assistive technology still need installed observation.
class Events {
  constructor() { this.events = new Map(); }
  addEventListener(type, listener) { const entries = this.events.get(type) ?? []; entries.push(listener); this.events.set(type, entries); }
  removeEventListener(type, listener) { this.events.set(type, (this.events.get(type) ?? []).filter(entry => entry !== listener)); }
  async dispatch(type, fields = {}) {
    const event = { target: this, currentTarget: this, type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...fields };
    await Promise.all((this.events.get(type) ?? []).map(listener => listener(event))); return event;
  }
}
class Element extends Events {
  constructor(tag, document) {
    super(); this.tagName = tag.toUpperCase(); this.nodeName = this.tagName;
    this.document = document; this.children = []; this.attributes = new Map(); this.dataset = {};
    this.hidden = false; this.disabled = false; this.isConnected = true; this.parentElement = null;
    this.style = { setProperty(name, value) { this[name] = String(value); }, removeProperty(name) { delete this[name]; } };
    this.textContent = ''; this.value = ''; this.open = false; this.rect = { left: 180, top: 160, width: 260, height: 50, right: 440, bottom: 210 };
    this.classes = new Set(); this.classList = { add: name => this.classes.add(name), remove: name => this.classes.delete(name), contains: name => this.classes.has(name), toggle: (name, force) => { if (force ?? !this.classes.has(name)) this.classes.add(name); else this.classes.delete(name); } };
  }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  contains(target) { for (let current = target; current; current = current.parentElement) if (current === this) return true; return false; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  focus() { this.document.activeElement = this; this.focusCount = (this.focusCount ?? 0) + 1; }
  getBoundingClientRect() { return { ...this.rect }; }
  getClientRects() { return this.hidden || !this.isConnected ? [] : [this.getBoundingClientRect()]; }
  scrollIntoView(options) { this.scrollOptions = options; this.scrollCalls = (this.scrollCalls ?? 0) + 1; }
  matches(selector) {
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    if (selector === 'dialog[open]') return this.tagName === 'DIALOG' && this.open;
    if (selector === 'details' || selector === 'DETAILS') return this.tagName === 'DETAILS';
    if (selector === 'summary') return this.tagName === 'SUMMARY';
    return selector.toUpperCase() === this.tagName;
  }
  closest(selector) { for (let current = this; current; current = current.parentElement) if (current.matches(selector)) return current; return null; }
  querySelector(selector) { return this.children.find(child => child.matches(selector)) ?? this.children.flatMap(child => child.children).find(child => child.matches(selector)) ?? null; }
}
class Dialog extends Element {
  constructor(document) { super('dialog', document); this.queue = []; this.opens = 0; }
  showModal() { this.open = true; this.opens++; }
  close() { this.open = false; this.queue.push(() => this.dispatch('close')); }
  async flushClose() { await this.queue.shift()?.(); }
}
const KEY = 'promptWizardTutorialV1';
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

function fixture({ saved = {}, canOffer = () => true, storageGet, storageSet, width = 1200, height = 800, scrollY = 0 } = {}) {
  const nodes = new Map(), selectors = new Map(), document = new Events(); document.activeElement = null;
  const add = (id, tag = 'div') => {
    const node = tag === 'dialog' ? new Dialog(document) : new Element(tag, document); node.id = id; nodes.set(id, node); selectors.set(`#${id}`, node); return node;
  };
  const ids = ['quick-tour', 'tour-dialog', 'tour-card', 'tour-highlight', 'tour-title', 'tour-description', 'tour-progress', 'tour-back', 'tour-next', 'tour-skip', 'tour-start', 'tour-later', 'tour-close'];
  for (const id of ids) add(id, id === 'tour-dialog' ? 'dialog' : id === 'quick-tour' || /tour-(?:back|next|skip|start|later|close)$/.test(id) ? 'button' : 'div');
  const $ = id => nodes.get(id);
  $('tour-dialog').append($('tour-highlight'), $('tour-card'));
  for (const id of ids.filter(id => !['quick-tour', 'tour-dialog', 'tour-highlight', 'tour-card'].includes(id))) $('tour-card').append($(id));
  $('tour-card').rect = { left: 0, top: 0, width: Math.min(340, width - 32), height: 240, right: Math.min(340, width - 32), bottom: 240 };
  const prompt = add('prompt', 'textarea'); prompt.value = 'Keep this unsaved draft.'; prompt.selectionStart = 3; prompt.selectionEnd = 8;
  const draft = add('draft-panel', 'details'), summary = add('draft-summary', 'summary'); draft.open = true; draft.append(summary, prompt); selectors.set('#draft-panel summary', summary); selectors.set('#draft-panel > summary', summary);
  add('review', 'button'); add('refinement-cards'); add('revision-preview'); add('optional-tools-button', 'button');
  const flow = {};
  for (const stage of ['draft', 'refine', 'preview']) {
    flow[stage] = add(`flow-${stage}`, 'li'); flow[stage].dataset.flowStep = stage;
    for (const selector of [`[data-flow-step="${stage}"]`, `[data-flow-step=${stage}]`, `.flow-steps [data-flow-step="${stage}"]`, `.flow-steps [data-flow-step=${stage}]`]) selectors.set(selector, flow[stage]);
  }
  const refineNav = add('refine-nav', 'a'), previewNav = add('preview-nav', 'a');
  selectors.set('.nav-item[href="#review-area"]', refineNav); selectors.set('.nav-item[href="#revision-preview"]', previewNav);
  const setup = add('model-setup-home'); selectors.set('.model-setup-home', setup);
  add('page-intro'); selectors.set('.page-intro', $('page-intro'));
  const body = add('body', 'body'), html = add('html', 'html'); html.clientWidth = width; html.clientHeight = height; document.body = body; document.documentElement = html;
  const otherDialog = add('other-dialog', 'dialog');
  document.activeElement = body;
  document.getElementById = id => $(id);
  document.querySelectorAll = selector => selector === 'dialog[open]' ? [otherDialog, $('tour-dialog')].filter(node => node.open) : selector === 'dialog' ? [otherDialog, $('tour-dialog')] : [];
  document.querySelector = selector => document.querySelectorAll(selector)[0] ?? selectors.get(selector) ?? null;
  const window = new Events(); Object.assign(window, { innerWidth: width, innerHeight: height, scrollY, scrollX: 0,
    matchMedia: () => ({ matches: true }), getComputedStyle: node => ({ display: node.hidden ? 'none' : 'block', visibility: 'visible' }) });
  const viewport = new Events(); Object.assign(viewport, { width, height, offsetTop: 0, offsetLeft: 0 }); window.visualViewport = viewport;
  const frames = new Map(); let nextFrame = 0;
  window.requestAnimationFrame = fn => { const id = ++nextFrame; const handle = setImmediate(() => { frames.delete(id); fn(); }); frames.set(id, handle); return id; };
  window.cancelAnimationFrame = id => { clearImmediate(frames.get(id)); frames.delete(id); };
  let reads = 0; const writes = [];
  const storage = { get: async key => { reads++; assert.equal(key, KEY); return storageGet ? storageGet(key) : { [KEY]: saved }; }, set: async value => { writes.push(structuredClone(value)); if (storageSet) return storageSet(value); } };
  const tour = createTutorial({ document, window, storage, canOffer });
  return { tour, $, prompt, draft, summary, setup, refineNav, previewNav, flow, otherDialog, document, window, viewport, writes, reads: () => reads };
}

test('first use offers a skippable introduction and remembers only the dismissal preference', async () => {
  const f = fixture(); const original = { value: f.prompt.value, start: f.prompt.selectionStart, end: f.prompt.selectionEnd };
  assert.equal(await f.tour.offer(), true);
  assert.equal(f.tour.getState().mode, 'invite'); assert.equal(f.$('tour-dialog').open, true);
  assert.equal(f.$('tour-start').hidden, false); assert.equal(f.$('tour-later').hidden, false);
  await f.$('tour-later').dispatch('click'); await f.$('tour-dialog').flushClose(); await tick();
  assert.equal(f.tour.getState().mode, 'closed'); assert.equal(await f.tour.offer(), false);
  assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: false } });
  assert.deepEqual({ value: f.prompt.value, start: f.prompt.selectionStart, end: f.prompt.selectionEnd }, original);
  assert.equal(JSON.stringify(f.writes).includes('unsaved draft'), false);
});

test('a remembered dismissal suppresses startup but Quick tour can replay from step one', async () => {
  const f = fixture({ saved: { schemaVersion: 1, dismissed: true, completed: false } });
  assert.equal(await f.tour.offer(), false); assert.equal(f.$('tour-dialog').open, false);
  await f.$('quick-tour').dispatch('click');
  assert.equal(f.tour.getState().mode, 'tour'); assert.equal(f.tour.getState().index, 0);
  assert.equal(f.$('tour-back').disabled, true); assert.equal(f.$('tour-start').hidden, true);
  f.tour.next(); assert.equal(f.tour.getState().index, 1);
  f.tour.dismiss(); await f.$('tour-dialog').flushClose();
  await f.$('quick-tour').dispatch('click'); assert.equal(f.tour.getState().index, 0);
  f.tour.dispose();
});

test('Back/Next stay bounded and finishing records completion without changing the draft', async () => {
  const f = fixture(); await f.tour.start(f.$('quick-tour'));
  f.tour.previous(); assert.equal(f.tour.getState().index, 0);
  for (let i = 1; i < TUTORIAL_STEPS.length; i++) { f.tour.next(); assert.equal(f.tour.getState().index, i); }
  assert.match(f.$('tour-next').textContent, /finish/i);
  f.tour.next(); await f.$('tour-dialog').flushClose(); await tick();
  assert.equal(f.tour.getState().mode, 'closed');
  assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: true } });
  assert.equal(f.prompt.value, 'Keep this unsaved draft.');
  assert.equal(f.document.activeElement, f.$('quick-tour'));
});

test('Escape and Skip tour both leave work intact and suppress another automatic invitation', async () => {
  for (const action of ['cancel', 'skip']) {
    const f = fixture(); await f.tour.start(f.$('quick-tour'));
    if (action === 'cancel') await f.$('tour-dialog').dispatch('cancel'); else await f.$('tour-skip').dispatch('click');
    await f.$('tour-dialog').flushClose(); await tick();
    assert.equal(f.tour.getState().mode, 'closed'); assert.equal(await f.tour.offer(), false);
    assert.equal(f.prompt.value, 'Keep this unsaved draft.');
    assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: false } });
  }
});

test('automatic invitation waits out active work, typing, another dialog or an already-scrolled page', async () => {
  const dirty = fixture({ canOffer: () => false }); assert.equal(await dirty.tour.offer(), false);
  const typing = fixture(); typing.document.activeElement = typing.prompt; assert.equal(await typing.tour.offer(), false);
  const modal = fixture(); modal.otherDialog.open = true; assert.equal(await modal.tour.offer(), false); assert.equal(modal.otherDialog.open, true);
  const scrolled = fixture({ scrollY: 200 }); assert.equal(await scrolled.tour.offer(), false);
  for (const f of [dirty, typing, modal, scrolled]) { assert.equal(f.$('tour-dialog').open, false); assert.deepEqual(f.writes, []); }
});

test('replay does not close another dialog or cancel work behind it', async () => {
  const f = fixture(); f.otherDialog.open = true;
  await f.tour.start(f.$('quick-tour'));
  assert.equal(f.otherDialog.open, true); assert.equal(f.otherDialog.queue.length, 0);
  assert.equal(f.$('tour-dialog').open, false); assert.equal(f.tour.getState().mode, 'closed');
});

test('a collapsed draft and unavailable future stages use visible fallbacks without revealing them', async () => {
  const f = fixture(); f.draft.open = false; f.$('refinement-cards').hidden = true; f.$('revision-preview').hidden = true;
  await f.tour.start(f.$('quick-tour')); await tick();
  assert.ok(f.summary.scrollCalls || f.flow.draft.scrollCalls, 'Tour explains the collapsed draft using an existing visible control');
  assert.equal(f.draft.open, false);
  f.tour.next(); f.tour.next(); await tick();
  assert.ok(f.refineNav.scrollCalls || f.flow.refine.scrollCalls);
  assert.match(f.$('tour-description').textContent, /after|when/i);
  assert.equal(f.$('refinement-cards').hidden, true);
  f.tour.next(); await tick();
  assert.ok(f.previewNav.scrollCalls || f.flow.preview.scrollCalls); assert.equal(f.$('revision-preview').hidden, true);
  f.tour.dispose();
});

test('narrow layouts can anchor future steps to their visible stage markers', async () => {
  const f = fixture({ width: 360, height: 640 });
  f.$('refinement-cards').hidden = true; f.$('revision-preview').hidden = true; f.refineNav.hidden = true; f.previewNav.hidden = true;
  await f.tour.start(f.$('quick-tour')); f.tour.next(); f.tour.next(); await tick();
  assert.ok(f.flow.refine.scrollCalls);
  const left = Number.parseFloat(f.$('tour-dialog').style.left), top = Number.parseFloat(f.$('tour-dialog').style.top);
  assert.ok(Number.isFinite(left) && Number.isFinite(top)); assert.ok(left >= 0 && top >= 0);
  f.tour.dispose();
});

test('simultaneous startup offers share storage loading and show a single invitation', async () => {
  const gate = deferred(); const f = fixture({ storageGet: () => gate.promise });
  const first = f.tour.offer(), second = f.tour.offer(); gate.resolve({ [KEY]: { schemaVersion: 1, dismissed: false, completed: false } });
  await Promise.all([first, second]);
  assert.equal(f.reads(), 1); assert.equal(f.$('tour-dialog').opens, 1);
  f.tour.dispose();
});

test('manual dismissal wins over an older pending first-use preference read', async () => {
  const gate = deferred(), f = fixture({ storageGet: () => gate.promise });
  const offer = f.tour.offer();
  await f.tour.start(f.$('quick-tour')); f.tour.dismiss();
  gate.resolve({ [KEY]: { schemaVersion: 1, dismissed: false, completed: false } });
  assert.equal(await offer, false); await tick();
  assert.equal(f.tour.getState().mode, 'closed'); assert.equal(await f.tour.offer(), false);
  assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: false } });
});

test('skipping an immediate manual replay does not downgrade previously saved completion', async () => {
  const gate = deferred(), f = fixture({ storageGet: () => gate.promise });
  await f.tour.start(f.$('quick-tour')); f.tour.dismiss();
  assert.equal(f.reads(), 1); assert.deepEqual(f.writes, [], 'Wait for stored preference before recording the new dismissal');
  gate.resolve({ [KEY]: { schemaVersion: 1, dismissed: true, completed: true } }); await tick();
  assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: true } });
  assert.equal(await f.tour.offer(), false);
});

test('a queued old close cannot dismiss a replayed tour or steal its focus', async () => {
  const f = fixture(); await f.tour.start(f.$('quick-tour')); f.tour.dismiss();
  await f.tour.start(f.$('quick-tour')); const active = f.document.activeElement;
  await f.$('tour-dialog').flushClose();
  assert.equal(f.$('tour-dialog').open, true); assert.equal(f.tour.getState().mode, 'tour'); assert.equal(f.document.activeElement, active);
  f.tour.dispose();
});

test('hidden/disconnected openers use the visible Quick tour control for return focus', async () => {
  const f = fixture(), opener = new Element('button', f.document); await f.tour.start(opener);
  opener.isConnected = false; f.tour.dismiss(); await f.$('tour-dialog').flushClose();
  assert.equal(f.document.activeElement, f.$('quick-tour'));
});

test('an externally closed native dialog clears the tutorial and remembers dismissal', async () => {
  const f = fixture(); await f.tour.start(f.$('quick-tour'));
  f.$('tour-dialog').close(); await f.$('tour-dialog').flushClose(); await tick();
  assert.equal(f.tour.getState().mode, 'closed'); assert.equal(f.$('tour-highlight').hidden, true);
  assert.equal(await f.tour.offer(), false);
  assert.deepEqual(f.writes.at(-1), { [KEY]: { schemaVersion: 1, dismissed: true, completed: false } });
});

test('leaving the tour restores the previous scroll position and page scrolling preference', async () => {
  const f = fixture({ scrollY: 50 }), scrolls = [];
  f.window.scrollTo = value => scrolls.push(value); f.document.documentElement.style.scrollBehavior = 'smooth';
  await f.tour.start(f.$('quick-tour'));
  assert.equal(f.document.documentElement.style.scrollBehavior, 'auto');
  f.window.scrollY = 600; f.tour.dismiss(); await f.$('tour-dialog').flushClose();
  assert.deepEqual(scrolls.at(-1), { top: 50, left: 0, behavior: 'auto' });
  assert.equal(f.document.documentElement.style.scrollBehavior, 'smooth');
});

test('scroll/resize positioning respects reduced motion and disposal stops future offers', async () => {
  const f = fixture(); await f.tour.start(f.$('quick-tour')); await tick();
  assert.notEqual(f.prompt.scrollOptions?.behavior, 'smooth');
  f.prompt.rect = { left: 100, top: 90, right: 380, bottom: 140, width: 280, height: 50 };
  await f.window.dispatch('resize'); await f.window.dispatch('scroll'); await f.viewport.dispatch('resize'); await tick();
  assert.ok(Number.isFinite(Number.parseFloat(f.$('tour-dialog').style.left)));
  f.tour.dispose(); assert.equal(await f.tour.offer(), false);
  assert.equal(f.prompt.value, 'Keep this unsaved draft.');
});

test('storage failure does not block using and dismissing the tour for this session', async () => {
  const f = fixture({ storageGet: () => { throw new Error('Unavailable'); }, storageSet: () => { throw new Error('Unavailable'); } });
  assert.equal(await f.tour.offer(), true); await f.$('tour-later').dispatch('click'); await tick();
  assert.equal(f.tour.getState().mode, 'closed'); assert.equal(await f.tour.offer(), false);
  await f.tour.start(f.$('quick-tour')); assert.equal(f.tour.getState().mode, 'tour');
  f.tour.dispose();
});
