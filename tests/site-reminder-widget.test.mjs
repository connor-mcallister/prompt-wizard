import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { REMINDER_ORIGINS } from '../extension/core/site-reminder.js';

const source = await readFile(new URL('../extension/site-reminder.js', import.meta.url), 'utf8');
const KEY = 'promptWizardSiteReminderV1';
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const settle = async () => { for (let step = 0; step < 10; step++) await Promise.resolve(); };

// Semantic fixture only. Website editor/text/storage APIs deliberately throw;
// this must remain a launcher, not a page reader or a typing observer.
function fixture({ enabled = true, granted = true, host = 'chatgpt.com', protocol = 'https:', frame = false,
  storageGet, status, open } = {}) {
  const reads = [], messages = [], runtimeListeners = [], storageListeners = [];
  const state = { enabled, granted }, document = { activeElement: { name: 'existing page control' } };
  let focuses = 0;
  class Element {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.parentElement = null; this.handlers = new Map(); this.disabled = false; this.textContent = ''; }
    append(...items) { this.children.push(...items); for (const item of items) item.parentElement = this; }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this); this.parentElement = null; }
    attachShadow(options) { this.shadowMode = options.mode; this.ownedShadow = new Element('shadow-root'); return this.ownedShadow; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(type, listener) { const list = this.handlers.get(type) ?? []; list.push(listener); this.handlers.set(type, list); }
    async fire(type) { const event = { stopped: false, stopPropagation() { this.stopped = true; } };
      for (const listener of this.handlers.get(type) ?? []) await listener(event); return event; }
    focus() { focuses++; document.activeElement = this; }
  }
  document.body = new Element('body'); document.documentElement = new Element('html');
  Object.defineProperty(document.body, 'innerText', { get() { throw new Error('Website text must not be read'); } });
  for (const name of ['querySelector', 'querySelectorAll', 'getElementById', 'addEventListener']) document[name] = () => { throw new Error(`Website ${name} must not be used`); };
  document.createElement = name => new Element(name);
  const location = { hostname: host, protocol };
  Object.defineProperty(location, 'href', { get() { throw new Error('Full site URL must not be read'); } });
  const window = {}; window.top = frame ? {} : window;
  const scope = { document, location, window,
    chrome: { runtime: { id: 'widget-test',
      onMessage: { addListener: listener => runtimeListeners.push(listener) },
      sendMessage: async payload => {
        messages.push(JSON.parse(JSON.stringify(payload)));
        if (payload.type === 'GET_SITE_REMINDER_STATUS') return status ? status() : { ok: true, enabled: state.enabled === true && state.granted };
        if (payload.type === 'OPEN_LIBRARIAN') return open ? open() : { ok: true };
        throw new Error('Unexpected action');
      } },
      storage: { local: { get: async key => { reads.push(key); return storageGet ? storageGet() : { [KEY]: state.enabled }; } },
        onChanged: { addListener: listener => storageListeners.push(listener) } } },
  };
  for (const name of ['localStorage', 'sessionStorage', 'history', 'MutationObserver', 'setTimeout']) Object.defineProperty(scope, name, { get() { throw new Error(`${name} must not be used`); } });
  const context = vm.createContext(scope);
  const inject = () => vm.runInContext(source, context);
  const widgets = () => document.body.children.filter(item => item.id === 'prompt-wizard-site-reminder');
  const parts = () => { const wrapper = widgets()[0], shadow = wrapper?.ownedShadow;
    return { wrapper, shadow, style: shadow?.children[0], open: shadow?.children[1]?.children[0], hide: shadow?.children[1]?.children[1], status: shadow?.children[2] }; };
  const storage = (value, area = 'local') => { const oldValue = state.enabled; state.enabled = value;
    for (const listener of storageListeners) listener({ [KEY]: { oldValue, newValue: value } }, area); };
  const remove = (sender = 'widget-test') => { for (const listener of runtimeListeners) listener({ type: 'REMOVE_SITE_REMINDER' }, { id: sender }); };
  inject();
  return { context, document, state, reads, messages, runtimeListeners, storageListeners, inject, widgets, parts, storage, remove, focuses: () => focuses };
}

test('all seven opted-in HTTPS sites get one compact static launcher without page reads or focus changes', async () => {
  for (const origin of REMINDER_ORIGINS) {
    const f = fixture({ host: new URL(origin).hostname }); await settle();
    assert.equal(f.widgets().length, 1); assert.deepEqual(f.reads, [KEY]);
    assert.deepEqual(f.messages, [{ type: 'GET_SITE_REMINDER_STATUS' }]);
    const parts = f.parts();
    assert.equal(parts.wrapper.shadowMode, 'closed');
    assert.equal(parts.open.attributes['aria-label'], 'Open AI Librarian prompt tool');
    assert.equal(parts.open.children[1].textContent, 'Librarian');
    assert.equal(parts.hide.attributes['aria-label'], 'Hide Librarian reminder on this page');
    assert.match(parts.style.textContent, /bottom:calc\(76px/);
    assert.doesNotMatch(parts.style.textContent, /animation|transition|100vh|100vw;|inset:0/);
    assert.equal(f.focuses(), 0); assert.equal(f.document.activeElement.name, 'existing page control');
  }
});

test('disabled, malformed or ungranted preferences cannot mount a reminder', async () => {
  for (const enabled of [false, 1, 'true', { enabled: true }]) {
    const f = fixture({ enabled }); await settle(); assert.equal(f.widgets().length, 0); assert.equal(f.messages.length, 0);
  }
  const absent = fixture({ storageGet: async () => ({}) }); await settle();
  assert.equal(absent.widgets().length, 0); assert.equal(absent.messages.length, 0);
  const f = fixture({ granted: false }); await settle(); assert.equal(f.widgets().length, 0);
  assert.deepEqual(f.messages, [{ type: 'GET_SITE_REMINDER_STATUS' }]);
});

test('unsupported hosts, HTTP and child frames cause no storage, messaging or DOM work', async () => {
  for (const options of [{ host: 'example.com' }, { host: 'grok.com' }, { host: 'chatgpt.com.attacker.test' }, { protocol: 'http:' }, { frame: true }]) {
    const f = fixture(options); await settle();
    assert.equal(f.widgets().length, 0); assert.equal(f.reads.length, 0); assert.equal(f.messages.length, 0);
    assert.equal(f.runtimeListeners.length, 0); assert.equal(f.storageListeners.length, 0);
  }
});

test('only an explicit launcher click sends OPEN_LIBRARIAN and concurrent clicks do not duplicate it', async () => {
  const gate = deferred(), f = fixture({ open: () => gate.promise }); await settle();
  const button = f.parts().open, work = button.fire('click'); await settle();
  assert.equal(button.disabled, true); await button.fire('click');
  assert.deepEqual(f.messages, [{ type: 'GET_SITE_REMINDER_STATUS' }, { type: 'OPEN_LIBRARIAN' }]);
  gate.resolve({ ok: true }); await work;
  assert.equal(button.disabled, false); assert.equal(f.parts().status.textContent, ''); assert.equal(f.focuses(), 0);
});

test('Hide lasts for this loaded page across reinjection and setting changes, without saving page data', async () => {
  const f = fixture(); await settle(); const event = await f.parts().hide.fire('click');
  assert.equal(event.stopped, true); assert.equal(f.widgets().length, 0);
  f.inject(); f.storage(false); f.storage(true); f.inject(); await settle();
  assert.equal(f.widgets().length, 0); assert.equal(f.runtimeListeners.length, 1); assert.equal(f.storageListeners.length, 1);
  assert.deepEqual(f.messages, [{ type: 'GET_SITE_REMINDER_STATUS' }]);
});

test('a removal message retires an outstanding preference read before it can mount', async () => {
  const gate = deferred(), f = fixture({ storageGet: () => gate.promise });
  f.remove(); gate.resolve({ [KEY]: true }); await settle();
  assert.equal(f.widgets().length, 0); assert.equal(f.messages.length, 0);
  f.storage(true); await settle(); assert.equal(f.widgets().length, 0);
  f.inject(); await settle(); assert.equal(f.widgets().length, 1, 'Explicit reinjection after enabling can wake an undismissed document');
});

test('storage disable retires an outstanding permission reply and does not remount by itself', async () => {
  const gate = deferred(), f = fixture({ status: () => gate.promise }); await settle();
  assert.equal(f.messages.length, 1); f.storage(false); gate.resolve({ ok: true, enabled: true }); await settle();
  assert.equal(f.widgets().length, 0); f.storage(true); await settle(); assert.equal(f.widgets().length, 0);
  f.inject(); await settle(); assert.equal(f.widgets().length, 1);
});

test('reinjection is idempotent and permission loss removes the old launcher', async () => {
  const f = fixture(); await settle(); f.inject(); f.inject(); await settle();
  assert.equal(f.widgets().length, 1); assert.equal(f.runtimeListeners.length, 1); assert.equal(f.storageListeners.length, 1);
  f.state.granted = false; f.inject(); await settle(); assert.equal(f.widgets().length, 0);
});

test('foreign cleanup messages and unrelated storage areas cannot remove the opted-in widget', async () => {
  const f = fixture(); await settle(); f.remove('not-this-extension');
  f.storage(false, 'sync'); await settle(); assert.equal(f.widgets().length, 1);
  f.remove(); assert.equal(f.widgets().length, 0);
});

test('opening failures stay in the small owned status and never display raw error details', async () => {
  let fail = true;
  const f = fixture({ open: async () => { if (fail) throw new Error('Private hypothetical prompt or browser details'); return { ok: true }; } });
  await settle(); await f.parts().open.fire('click');
  assert.equal(f.parts().open.disabled, false); assert.match(f.parts().status.textContent, /Could not open.*toolbar/);
  assert.doesNotMatch(f.parts().status.textContent, /Private|hypothetical/);
  fail = false; await f.parts().open.fire('click'); assert.equal(f.parts().status.textContent, '');
});

test('pending opening remains locked across removal/reinjection without poisoning the replacement widget', async () => {
  const gate = deferred(), f = fixture({ open: () => gate.promise }); await settle();
  const work = f.parts().open.fire('click'); await settle();
  f.remove(); f.inject(); await settle(); assert.equal(f.widgets().length, 1); assert.equal(f.parts().open.disabled, true);
  await f.parts().open.fire('click'); assert.equal(f.messages.filter(item => item.type === 'OPEN_LIBRARIAN').length, 1);
  gate.resolve({ ok: false }); await work;
  assert.equal(f.parts().open.disabled, false); assert.equal(f.parts().status.textContent, '');
});

test('failed status lookup fails closed and widget interactions do not bubble into site controls', async () => {
  const unavailable = fixture({ status: async () => { throw new Error('Extension context unavailable'); } }); await settle();
  assert.equal(unavailable.widgets().length, 0);
  const f = fixture(); await settle();
  for (const type of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) assert.equal((await f.parts().shadow.fire(type)).stopped, true);
});
