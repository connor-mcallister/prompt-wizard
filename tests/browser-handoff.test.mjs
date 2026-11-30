import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createBrowserHandoff } from '../extension/ui/browser-handoff.js';

// In-memory controls exercise the real controller. They do not establish real
// Chrome focus, clipboard permissions, site loading or installed geometry.
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
function fixture({ copy, open } = {}) {
  const nodes = new Map(), closeEvents = [], copies = [], opens = [], statuses = [];
  const doc = { activeElement: null };
  class Element {
    constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null;
      this.hidden = false; this.disabled = false; this.open = false; this.isConnected = true; this.textContent = ''; this.value = ''; this.handlers = new Map(); }
    replaceChildren(...items) { this.children = items; for (const child of items) child.parentElement = this; }
    contains(child) { for (let item = child; item; item = item.parentElement) if (item === this) return true; return false; }
    addEventListener(type, handler) { const list = this.handlers.get(type) ?? []; list.push(handler); this.handlers.set(type, list); }
    async fire(type) { const event = { prevented: false, preventDefault() { this.prevented = true; } };
      for (const handler of this.handlers.get(type) ?? []) await handler(event); return event; }
    focus() { doc.activeElement = this; }
    select() { this.selectionStart = 0; this.selectionEnd = this.value.length; }
    getClientRects() { return this.hidden ? [] : [{ width: 100, height: 40 }]; }
    showModal() { this.open = true; }
    close() { this.open = false; closeEvents.push(() => this.fire('close')); }
  }
  const $ = id => { if (!nodes.has(id)) nodes.set(id, new Element()); return nodes.get(id); };
  doc.getElementById = $; doc.createElement = tag => new Element(tag);
  const dialog = $('handoff-dialog');
  for (const id of ['handoff-service', 'handoff-copy-open', 'handoff-open-site', 'handoff-close', 'handoff-status', 'handoff-destination', 'handoff-manual']) $(id).parentElement = dialog;
  $('handoff-manual-text').parentElement = $('handoff-manual');
  const state = { candidate: {}, text: '  A fictional edited prompt.\nKeep this whitespace.\n', usable: true };
  let clipboard = '';
  const ui = createBrowserHandoff({ document: doc, getPreview: () => state,
    copyText: async text => { copies.push(text); if (copy) await copy(text); clipboard = text; },
    openSite: async id => { opens.push(id); if (open) await open(id); },
    onStatus: message => statuses.push(message), returnFallback: () => $('revised-prompt') });
  return { $, doc, state, ui, copies, opens, statuses, clipboard: () => clipboard,
    choose: async id => { $('handoff-service').value = id; await $('handoff-service').fire('change'); },
    start: async (id = 'chatgpt') => { ui.open($('handoff-open')); $('handoff-service').value = id; await $('handoff-service').fire('change'); },
    flushClose: async () => { while (closeEvents.length) await closeEvents.shift()(); } };
}

test('handoff stays behind one named action and the error-only copy field is readonly in the modal', async () => {
  const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
  for (const id of ['handoff-open', 'handoff-dialog', 'handoff-title', 'handoff-service', 'handoff-copy-open', 'handoff-open-site', 'handoff-manual', 'handoff-manual-text', 'handoff-close', 'handoff-status', 'handoff-destination']) {
    assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
  }
  assert.match(html, /<dialog id="handoff-dialog"[^>]*aria-labelledby="handoff-title"/);
  assert.match(html, /<textarea id="handoff-manual-text"[^>]*readonly/);
  assert.match(html, /<div id="handoff-manual" hidden>/);
  const f = fixture(); f.ui.open(f.$('handoff-open')); await f.choose('claude');
  assert.equal(f.$('handoff-service').children.length, 8, 'Seven choices plus a neutral placeholder');
  assert.equal(f.copies.length, 0); assert.equal(f.opens.length, 0);
  f.ui.close(); await f.flushClose();
  assert.equal(f.doc.activeElement, f.$('handoff-open'));
});

test('a deliberate launch copies the exact edited text and opens only the chosen service without consuming work', async () => {
  const f = fixture(), candidate = f.state.candidate, before = { ...f.state };
  await f.start('gemini'); assert.equal(await f.ui.copyAndOpen(), true);
  assert.deepEqual(f.copies, [before.text]); assert.deepEqual(f.opens, ['gemini']);
  assert.equal(f.clipboard(), before.text); assert.equal(f.state.candidate, candidate); assert.deepEqual(f.state, before);
  assert.match(f.statuses.at(-1), /Gemini opened.*New chat.*paste.*send/i);
  assert.equal(f.statuses.join('').includes(before.text), false, 'Status must not repeat prompt content');
});

test('empty, absent, stale or unusable previews cannot be copied or opened', async () => {
  for (const change of [state => { state.candidate = null; }, state => { state.text = ' \n '; }, state => { state.usable = false; }]) {
    const f = fixture(); change(f.state);
    assert.equal(f.ui.open(), false); assert.equal(f.$('handoff-open').disabled, true);
    assert.equal(await f.ui.copyAndOpen(), false); assert.equal(f.copies.length, 0); assert.equal(f.opens.length, 0);
  }
  const f = fixture(); await f.start(); f.state.usable = false; f.ui.sync();
  assert.equal(f.$('handoff-copy-open').disabled, true); assert.equal(await f.ui.copyAndOpen(), false);
  assert.equal(f.opens.length, 0); assert.equal(f.copies.length, 0);
});

test('clipboard rejection selects an error-only field inside the modal and opens nothing until chosen', async () => {
  const f = fixture({ copy: async () => { throw new Error('Fictional clipboard denial with private error details'); } });
  await f.start('claude'); assert.equal(await f.ui.copyAndOpen(), false);
  const field = f.$('handoff-manual-text');
  assert.equal(f.$('handoff-dialog').open, true); assert.equal(f.$('handoff-manual').hidden, false);
  assert.equal(field.value, f.state.text); assert.equal(field.selectionEnd, f.state.text.length);
  assert.equal(f.doc.activeElement, field); assert.ok(f.$('handoff-dialog').contains(field));
  assert.equal(f.opens.length, 0); assert.equal(f.$('handoff-open-site').hidden, false);
  assert.match(f.$('handoff-status').textContent, /Clipboard access was unavailable/);
  assert.doesNotMatch(f.$('handoff-status').textContent, /private error details/);
  assert.equal(await f.ui.openAfterCopy(), true); assert.deepEqual(f.opens, ['claude']); assert.equal(f.copies.length, 1);
  assert.equal(f.$('handoff-manual').hidden, true); assert.equal(field.value, '');
  assert.doesNotMatch(f.$('handoff-status').textContent, /Prompt copied/, 'Manual copy is instructed, not falsely verified');
});

test('a failed opening preserves copied text and permits an explicit retry without recopying', async () => {
  let failures = 1;
  const f = fixture({ open: async () => { if (failures--) throw new Error('Fictional browser failure'); } });
  await f.start('deepseek'); assert.equal(await f.ui.copyAndOpen(), false);
  assert.equal(f.clipboard(), f.state.text); assert.match(f.$('handoff-status').textContent, /was copied.*could not open/);
  assert.equal(f.$('handoff-manual').hidden, true); assert.equal(f.$('handoff-open-site').disabled, false);
  assert.equal(await f.ui.openAfterCopy(), true);
  assert.equal(f.copies.length, 1); assert.deepEqual(f.opens, ['deepseek', 'deepseek']);
});

test('concurrent launch clicks issue one clipboard write and one tab opening', async () => {
  const gate = deferred(), f = fixture({ copy: () => gate.promise }); await f.start();
  const first = f.ui.copyAndOpen(); assert.equal(await f.ui.copyAndOpen(), false);
  assert.equal(f.copies.length, 1); assert.equal(f.$('handoff-copy-open').disabled, true);
  gate.resolve(); assert.equal(await first, true); assert.deepEqual(f.opens, ['chatgpt']);
});

test('changed text, candidate identity, source validity or destination prevents an old copy opening a tab', async () => {
  for (const change of [f => { f.state.text += ' Changed.'; }, f => { f.state.candidate = {}; },
    f => { f.state.usable = false; }, f => { f.$('handoff-service').value = 'qwen'; }]) {
    const gate = deferred(), f = fixture({ copy: () => gate.promise }); await f.start();
    const work = f.ui.copyAndOpen(); change(f); gate.resolve();
    assert.equal(await work, false); assert.equal(f.opens.length, 0);
  }
});

test('retired clipboard writes remain serialized across close/reopen before a new prompt is handed off', async () => {
  const gate = deferred(); let first = true;
  const f = fixture({ copy: () => { if (first) { first = false; return gate.promise; } } });
  await f.start('chatgpt'); const old = f.ui.copyAndOpen();
  f.ui.close(); f.state.candidate = {}; f.state.text = 'New prompt for a separate handoff.';
  await f.start('claude'); const notice = f.$('handoff-status').textContent;
  assert.equal(f.$('handoff-copy-open').disabled, true);
  assert.match(f.$('handoff-copy-open').textContent, /Finishing earlier copy/);
  assert.equal(await f.ui.copyAndOpen(), false); assert.equal(f.copies.length, 1);
  gate.resolve(); assert.equal(await old, false); assert.equal(f.opens.length, 0);
  assert.equal(f.$('handoff-status').textContent, notice, 'Old completion must not overwrite the reopened guidance');
  assert.equal(f.$('handoff-copy-open').disabled, false);
  assert.equal(await f.ui.copyAndOpen(), true);
  assert.deepEqual(f.copies, ['  A fictional edited prompt.\nKeep this whitespace.\n', f.state.text]);
  assert.equal(f.clipboard(), f.state.text); assert.deepEqual(f.opens, ['claude']);
});

test('preview sync also retires pending copies without allowing overlapping writes', async () => {
  const gate = deferred(); let first = true;
  const f = fixture({ copy: () => { if (first) { first = false; return gate.promise; } } });
  await f.start(); const old = f.ui.copyAndOpen(); f.state.text = 'A newly edited valid preview.'; f.ui.sync();
  assert.equal(await f.ui.copyAndOpen(), false); assert.equal(f.copies.length, 1);
  gate.resolve(); assert.equal(await old, false); assert.equal(f.opens.length, 0);
  assert.equal(await f.ui.copyAndOpen(), true); assert.equal(f.clipboard(), f.state.text);
});

test('discard/reset clearing prevents pending handoff and removes error-copy text', async () => {
  for (const clear of [f => f.ui.clear(), f => { f.state.candidate = null; f.ui.sync(); }]) {
    const gate = deferred(), f = fixture({ copy: () => gate.promise }); await f.start(); const work = f.ui.copyAndOpen();
    clear(f); assert.equal(f.$('handoff-dialog').open, false); gate.resolve(); assert.equal(await work, false);
    assert.equal(f.opens.length, 0); assert.equal(f.$('handoff-manual-text').value, '');
  }
  const f = fixture({ copy: async () => { throw new Error('Denied'); } }); await f.start(); await f.ui.copyAndOpen();
  assert.ok(f.$('handoff-manual-text').value); f.ui.clear();
  assert.equal(f.$('handoff-manual-text').value, ''); assert.equal(f.$('handoff-manual').hidden, true);
});

test('a queued close event cannot cancel or refocus a reopened dialog', async () => {
  const f = fixture(); await f.start('chatgpt'); f.ui.close(); await f.start('qwen');
  const notice = f.$('handoff-status').textContent;
  await f.flushClose(); assert.equal(f.$('handoff-dialog').open, true);
  assert.equal(f.$('handoff-service').value, 'qwen'); assert.equal(f.doc.activeElement, f.$('handoff-service'));
  assert.equal(f.$('handoff-status').textContent, notice);
  assert.equal(await f.ui.copyAndOpen(), true); assert.deepEqual(f.opens, ['qwen']);
});

test('Escape cancels the dialog, preserves the preview and restores the opener', async () => {
  const f = fixture(), before = { ...f.state }; await f.start();
  const event = await f.$('handoff-dialog').fire('cancel');
  assert.equal(event.prevented, true); assert.equal(f.$('handoff-dialog').open, false);
  await f.flushClose(); assert.equal(f.doc.activeElement, f.$('handoff-open'));
  assert.deepEqual(f.state, before); assert.equal(f.copies.length, 0); assert.equal(f.opens.length, 0);
});
