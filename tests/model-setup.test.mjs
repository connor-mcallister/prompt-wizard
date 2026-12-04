import test from 'node:test';
import assert from 'node:assert/strict';
import { createModelSetup } from '../extension/ui/model-setup.js';

// Semantic dialog/controller simulation. Native Chrome focus, permissions,
// persistence and screen-reader behavior still require an installed check.
class Element {
  constructor(document) {
    this.document = document; this.hidden = false; this.disabled = false; this.isConnected = true;
    this.parentElement = null; this.events = new Map(); this.attributes = new Map(); this.textContent = '';
  }
  addEventListener(type, listener) { const list = this.events.get(type) ?? []; list.push(listener); this.events.set(type, list); }
  dispatch(type) { for (const listener of this.events.get(type) ?? []) listener({ target: this, type }); }
  focus() { this.document.activeElement = this; this.focusCount = (this.focusCount ?? 0) + 1; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); if (name === 'value') delete this.value; }
  contains(target) { for (let item = target; item; item = item.parentElement) if (item === this) return true; return false; }
}
class Dialog extends Element {
  constructor(document) { super(document); this.open = false; this.queue = []; this.opens = 0; }
  showModal() { this.open = true; this.opens++; }
  close() { this.open = false; this.queue.push(() => this.dispatch('close')); }
  flush() { this.queue.shift()?.(); }
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

function fixture(overrides = {}) {
  const nodes = new Map(), doc = { activeElement: null, getElementById: id => nodes.get(id) };
  const add = id => { const element = new Element(doc); nodes.set(id, element); return element; };
  const dialog = new Dialog(doc), openButton = add('model-setup-open'), closeButton = add('model-setup-close');
  const statusSummary = add('model-setup-summary'), heading = add('model-setup-title');
  closeButton.parentElement = heading.parentElement = dialog;
  const widgets = {};
  for (const id of ['classifier', 'writing']) {
    widgets[id] = {};
    for (const name of ['title', 'status', 'detail', 'progress', 'install', 'cancel', 'remove']) {
      widgets[id][name] = add(`setup-${id}-${name}`); widgets[id][name].parentElement = dialog;
    }
  }
  const prompt = add('prompt'); prompt.value = 'Keep this unsaved draft.'; prompt.selectionStart = 3; prompt.selectionEnd = 7;
  const states = new Map(['classifier', 'writing'].map(id => [id, { status: 'missing', source: 'browser' }]));
  const calls = [], installed = [], removed = [];
  const manager = {
    getStatus: async id => { calls.push(['status', id]); return { ...states.get(id) }; },
    install: async id => { calls.push(['install', id]); states.set(id, { status: 'installed', source: 'browser' }); },
    remove: async id => { calls.push(['remove', id]); states.set(id, { status: 'missing', source: 'browser' }); },
    ...overrides,
  };
  const setup = createModelSetup({ dialog, openButton, closeButton, statusSummary,
    models: [{ id: 'classifier', bytes: 23000000 }, { id: 'writing', bytes: 512000000 }], manager,
    onInstalled: id => installed.push(id), onRemoved: id => removed.push(id), document: doc });
  return { setup, doc, dialog, openButton, closeButton, statusSummary, heading, widgets, prompt, states, calls, installed, removed, manager };
}

test('opening and closing optional setup preserves the draft and restores its opener', async () => {
  const f = fixture(); await f.setup.refresh();
  f.openButton.dispatch('click'); await tick();
  assert.equal(f.dialog.open, true); assert.equal(f.doc.activeElement, f.heading);
  assert.equal(f.calls.some(([kind]) => kind === 'install'), false);
  f.closeButton.dispatch('click'); f.dialog.flush();
  assert.equal(f.doc.activeElement, f.openButton);
  assert.equal(f.prompt.value, 'Keep this unsaved draft.');
  assert.deepEqual([f.prompt.selectionStart, f.prompt.selectionEnd], [3, 7]);
});

test('opening from a missing writing feature focuses that helper without starting its download', async () => {
  const f = fixture(); await f.setup.refresh();
  f.setup.open(f.prompt, 'writing'); await tick();
  assert.equal(f.dialog.open, true); assert.equal(f.doc.activeElement, f.widgets.writing.title);
  assert.equal(f.calls.some(([kind]) => kind === 'install'), false);
  assert.equal(f.prompt.value, 'Keep this unsaved draft.');
  f.setup.close(); f.dialog.flush(); assert.equal(f.doc.activeElement, f.prompt);
});

test('download is a direct click action; progress and completion do not require reopening or reloading', async () => {
  const gate = deferred(); let options, started = false;
  const f = fixture({ install(id, received) { started = true; options = received; return gate.promise; } });
  f.setup.open(); await tick(); const w = f.widgets.classifier;
  w.install.focus();
  w.install.dispatch('click');
  assert.equal(started, true, 'Permission request remains in the original click task');
  assert.equal(w.install.disabled, true); assert.equal(w.cancel.hidden, false);
  assert.equal(f.doc.activeElement, w.cancel);
  options.onProgress({ status: 'downloading', receivedBytes: 1048576, totalBytes: 2097152 });
  assert.match(w.status.textContent, /1\.0 MB of 2\.0 MB/);
  assert.equal(w.progress.value, 1048576);
  options.onProgress({ status: 'verifying' }); assert.match(w.status.textContent, /Checking/);
  f.states.set('classifier', { status: 'installed', source: 'browser' }); gate.resolve(); await tick();
  assert.match(w.status.textContent, /Downloaded · ready to try/);
  assert.equal(w.progress.hidden, true); assert.equal(w.install.hidden, true); assert.equal(w.remove.hidden, false);
  assert.equal(f.doc.activeElement, w.title);
  assert.deepEqual(f.installed, ['classifier']); assert.equal(f.prompt.value, 'Keep this unsaved draft.');
});

test('closing and reopening setup leaves a download running and never starts a duplicate', async () => {
  const gate = deferred(); let installs = 0;
  const f = fixture({ install() { installs++; return gate.promise; } }); await f.setup.refresh();
  f.setup.open(); f.widgets.classifier.install.dispatch('click');
  f.setup.close(); f.dialog.flush();
  assert.equal(f.dialog.open, false); assert.match(f.statusSummary.textContent, /in progress/);
  f.setup.open(); await tick(); f.widgets.classifier.install.dispatch('click');
  assert.equal(installs, 1); assert.equal(f.widgets.classifier.cancel.hidden, false);
  f.states.set('classifier', { status: 'installed', source: 'browser' }); gate.resolve(); await tick();
  assert.deepEqual(f.installed, ['classifier']); assert.equal(f.dialog.open, true);
  assert.equal(f.doc.activeElement, f.heading);
});

test('cancel aborts only the requested download and offers retry after cleanup', async () => {
  const gate = deferred(); let signal;
  const f = fixture({ install(id, options) { signal = options.signal; return gate.promise; } });
  await f.setup.refresh(); const w = f.widgets.writing;
  w.install.dispatch('click'); w.cancel.dispatch('click');
  assert.equal(signal.aborted, true); assert.equal(w.cancel.disabled, true);
  gate.reject(Object.assign(new Error('Stopped'), { name: 'AbortError' })); await tick();
  assert.match(w.status.textContent, /stopped/); assert.equal(w.install.textContent, 'Try again');
  assert.equal(w.install.disabled, false); assert.deepEqual(f.installed, []);
  assert.match(f.widgets.classifier.status.textContent, /Not downloaded/);
});

test('download failure explains recovery without claiming the feature is installed', async () => {
  const f = fixture({ install: async () => { throw new Error('There is not enough browser storage. Free some space and try again.'); } });
  await f.setup.refresh(); f.widgets.writing.install.dispatch('click'); await tick();
  assert.match(f.widgets.writing.status.textContent, /not enough browser storage/);
  assert.equal(f.widgets.writing.install.textContent, 'Try again');
  assert.equal(f.widgets.writing.remove.hidden, true); assert.deepEqual(f.installed, []);
});

test('Cancel racing a completed installation reports the stored model and keeps removal available', async () => {
  for (const code of ['CANCEL_TOO_LATE', 'CANCELLED']) {
    const gate = deferred();
    const f = fixture({ install: () => gate.promise }); await f.setup.refresh();
    const w = f.widgets.classifier;
    w.install.dispatch('click'); w.cancel.dispatch('click');
    f.states.set('classifier', { status: 'installed', source: 'browser' });
    gate.reject(Object.assign(new Error('The download completed before cancellation.'), { code, name: code === 'CANCELLED' ? 'AbortError' : 'ModelSetupError' }));
    await tick();
    assert.match(w.status.textContent, /Downloaded · ready to try/);
    assert.equal(w.remove.hidden, false); assert.equal(w.install.hidden, true); assert.equal(w.cancel.hidden, true);
    assert.deepEqual(f.installed, ['classifier']);
    await f.setup.refresh(); assert.deepEqual(f.installed, ['classifier'], 'Status refresh does not repeat the installation callback');
  }
});

test('a rolled-back cancellation stays pending until storage confirms that no model was installed', async () => {
  const gate = deferred(), check = deferred(); let checkingCancellation = false;
  const f = fixture({
    install: () => gate.promise,
    getStatus: async id => id === 'classifier' && checkingCancellation ? check.promise : { ...f.states.get(id) },
  });
  await f.setup.refresh(); const w = f.widgets.classifier;
  w.install.dispatch('click'); w.cancel.dispatch('click'); checkingCancellation = true;
  gate.reject(Object.assign(new Error('Cancelled'), { name: 'AbortError' })); await tick();
  assert.equal(w.install.hidden, true); assert.equal(w.cancel.disabled, true); assert.deepEqual(f.installed, []);
  check.resolve({ status: 'missing', source: 'browser' }); await tick();
  assert.match(w.status.textContent, /stopped/); assert.equal(w.install.textContent, 'Try again');
  assert.equal(w.install.disabled, false); assert.equal(w.remove.hidden, true); assert.deepEqual(f.installed, []);
});

test('an unreadable status after cancellation does not falsely claim that nothing was installed', async () => {
  const gate = deferred(); let unreadable = false;
  const f = fixture({ install: () => gate.promise, getStatus: async id => {
    if (unreadable) throw new Error('Storage unavailable');
    return { ...f.states.get(id) };
  } });
  await f.setup.refresh(); f.widgets.classifier.install.dispatch('click'); f.widgets.classifier.cancel.dispatch('click');
  unreadable = true; gate.reject(Object.assign(new Error('The download finished'), { code: 'CANCEL_TOO_LATE' })); await tick();
  assert.match(f.widgets.classifier.status.textContent, /could not check whether the download was saved/);
  assert.doesNotMatch(f.widgets.classifier.status.textContent, /Download stopped/);
  assert.deepEqual(f.installed, []);
});

test('an installation is not reported ready until the manager confirms its stored files', async () => {
  const f = fixture({ install: async () => {} }); await f.setup.refresh();
  f.widgets.classifier.install.dispatch('click'); await tick();
  assert.match(f.widgets.classifier.status.textContent, /could not be confirmed/);
  assert.deepEqual(f.installed, []); assert.equal(f.widgets.classifier.install.disabled, false);
});

test('browser downloads can be removed; project-file installations cannot be removed from this screen', async () => {
  const f = fixture();
  f.states.set('classifier', { status: 'installed', source: 'browser' });
  f.states.set('writing', { status: 'installed', source: 'project' }); await f.setup.refresh();
  assert.equal(f.widgets.classifier.remove.hidden, false); assert.equal(f.widgets.writing.remove.hidden, true);
  assert.match(f.widgets.writing.status.textContent, /Project files found/);
  f.widgets.writing.remove.dispatch('click'); await tick();
  assert.equal(f.calls.some(([kind, id]) => kind === 'remove' && id === 'writing'), false);
  f.widgets.classifier.remove.dispatch('click'); await tick();
  assert.deepEqual(f.removed, ['classifier']); assert.equal(f.widgets.classifier.install.hidden, false);
  assert.equal(f.widgets.classifier.remove.hidden, true); assert.equal(f.prompt.value, 'Keep this unsaved draft.');
});

test('an earlier status check cannot replace an in-progress download', async () => {
  const stale = deferred(), install = deferred(); let checks = 0;
  const f = fixture({ getStatus: async id => {
    if (id === 'classifier' && ++checks === 2) return stale.promise;
    return { ...f.states.get(id) };
  }, install: () => install.promise });
  await f.setup.refresh(); const refresh = f.setup.refresh();
  f.widgets.classifier.install.dispatch('click');
  stale.resolve({ status: 'missing' }); await refresh;
  assert.equal(f.widgets.classifier.cancel.hidden, false); assert.equal(f.widgets.classifier.install.disabled, true);
  f.states.set('classifier', { status: 'installed', source: 'browser' }); install.resolve(); await tick();
  assert.match(f.widgets.classifier.status.textContent, /ready to try/);
});

test('a failed removal keeps an existing download available and offers the same remove action again', async () => {
  let fail = true;
  const f = fixture({ remove: async id => {
    if (fail) throw new Error('The download could not be removed. Try again.');
    f.states.set(id, { status: 'missing', source: 'browser' });
  } });
  f.states.set('classifier', { status: 'installed', source: 'browser' }); await f.setup.refresh();
  f.widgets.classifier.remove.dispatch('click'); await tick();
  assert.match(f.widgets.classifier.status.textContent, /could not be removed/);
  assert.equal(f.widgets.classifier.remove.hidden, false);
  assert.equal(f.widgets.classifier.install.hidden, true);
  assert.deepEqual(f.removed, []);
  fail = false; f.widgets.classifier.remove.dispatch('click'); await tick();
  assert.deepEqual(f.removed, ['classifier']);
  assert.equal(f.widgets.classifier.install.hidden, false);
});

test('unavailable browser storage keeps setup optional and does not enable a download', async () => {
  const f = fixture({ getStatus: async () => ({ status: 'unavailable' }) }); await f.setup.refresh();
  assert.equal(f.widgets.classifier.install.disabled, true);
  assert.match(f.widgets.classifier.status.textContent, /Basic review still works/);
  assert.equal(f.calls.some(([kind]) => kind === 'install'), false);
});

test('queued close events cannot steal focus after setup reopens', async () => {
  const f = fixture(); await f.setup.refresh();
  f.setup.open(); f.setup.close(); f.setup.open(); f.dialog.flush();
  assert.equal(f.dialog.open, true); assert.equal(f.doc.activeElement, f.heading);
  f.setup.close(false); f.prompt.focus(); f.dialog.flush();
  assert.equal(f.doc.activeElement, f.prompt);
});
