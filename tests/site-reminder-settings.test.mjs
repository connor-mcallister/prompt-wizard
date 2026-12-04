import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSiteReminderSettings } from '../extension/ui/site-reminder.js';
import { REMINDER_KEY, REMINDER_ORIGINS } from '../extension/core/site-reminder.js';

const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const event = () => { const handlers = new Set(); return { addListener: handler => handlers.add(handler), removeListener: handler => handlers.delete(handler), emit: (...args) => { for (const handler of handlers) handler(...args); }, get count() { return handlers.size; } }; };
const tick = () => new Promise(done => setImmediate(done));
function fixture({ preference = false, origins = [], request, send, remove, read } = {}) {
  const nodes = new Map(), calls = [];
  const $ = id => { if (!nodes.has(id)) nodes.set(id, { textContent: '', disabled: false, handlers: new Map(),
    addEventListener(type, handler) { this.handlers.set(type, handler); }, fire(type) { return this.handlers.get(type)?.(); } }); return nodes.get(id); };
  const state = { preference, origins: new Set(origins) };
  const api = { storage: { onChanged: event(), local: {
    get: async () => { if (read) await read(); return { [REMINDER_KEY]: state.preference }; },
    set: () => { throw new Error('The UI must not write preferences directly'); },
  } }, permissions: { onAdded: event(), onRemoved: event(),
    contains: async options => options.origins.every(origin => state.origins.has(origin)),
    request: options => { calls.push({ action: 'request', options }); return (async () => {
      const allowed = request ? await request(options) : true;
      if (allowed) for (const origin of options.origins) state.origins.add(origin);
      return allowed;
    })(); },
    remove: async options => { calls.push({ action: 'remove', options }); const removed = remove ? await remove(options) : true;
      if (removed) for (const origin of options.origins) state.origins.delete(origin); return removed; },
  }, runtime: { sendMessage: async message => {
    calls.push({ action: 'message', message }); const response = send ? await send(message) : null;
    if (response) return response;
    state.preference = message.enabled === true;
    return { ok: true, enabled: state.preference, grantedOrigins: REMINDER_ORIGINS.filter(origin => state.origins.has(origin)) };
  } } };
  const ui = createSiteReminderSettings({ document: { getElementById: $ }, api });
  return { ui, $, state, calls, api };
}

test('site reminder settings stay closed inside preferences and initialize without requesting access', async () => {
  const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
  const details = html.match(/<details id="site-reminder-settings"[^>]*>/)?.[0];
  assert.ok(details); assert.doesNotMatch(details, /\sopen(?:\s|>)/);
  assert.ok(html.indexOf('id="site-reminder-settings"') > html.indexOf('id="preferences-panel"'));
  for (const id of ['site-reminder-enable', 'site-reminder-disable', 'site-reminder-status']) assert.equal(html.split(`id="${id}"`).length - 1, 1);
  const f = fixture(); await f.ui.ready;
  assert.deepEqual(f.calls, []); assert.equal(f.state.preference, false);
  assert.match(f.$('site-reminder-status').textContent, /^Off/);
  assert.equal(f.$('site-reminder-enable').disabled, false); assert.equal(f.$('site-reminder-disable').disabled, true);
});

test('Enable requests only the seven chat origins synchronously from its click before configuring', async () => {
  const gate = deferred(), f = fixture({ request: () => gate.promise }); await f.ui.ready;
  const work = f.$('site-reminder-enable').fire('click');
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0].action, 'request');
  assert.deepEqual(f.calls[0].options.origins, [...REMINDER_ORIGINS]);
  assert.equal(f.$('site-reminder-enable').disabled, true); assert.equal(f.$('site-reminder-disable').disabled, false);
  gate.resolve(true); assert.equal(await work, true);
  assert.deepEqual(f.calls[1], { action: 'message', message: { type: 'SET_SITE_REMINDER', enabled: true } });
  assert.equal(f.state.preference, true); assert.match(f.$('site-reminder-status').textContent, /On for 7/);
});

test('declining access leaves the feature off and sends no enable message', async () => {
  const f = fixture({ request: async () => false }); await f.ui.ready;
  assert.equal(await f.ui.enable(), false); assert.equal(f.calls.length, 1);
  assert.equal(f.state.preference, false); assert.equal(f.state.origins.size, 0);
  assert.match(f.$('site-reminder-status').textContent, /not allowed.*not been enabled/);
  assert.equal(f.$('site-reminder-enable').disabled, false);
});

test('Turn off cleans background state before removing only reminder origins', async () => {
  const retained = 'https://huggingface.co/*';
  const f = fixture({ preference: true, origins: [...REMINDER_ORIGINS, retained] }); await f.ui.ready;
  assert.equal(await f.$('site-reminder-disable').fire('click'), true);
  assert.deepEqual(f.calls.map(call => call.action), ['message', 'remove']);
  assert.deepEqual(f.calls[0].message, { type: 'SET_SITE_REMINDER', enabled: false });
  assert.deepEqual(f.calls[1].options.origins, [...REMINDER_ORIGINS]);
  assert.deepEqual([...f.state.origins], [retained]); assert.equal(f.state.preference, false);
  assert.match(f.$('site-reminder-status').textContent, /^Off/);
});

test('failed setup does not claim enabled and leaves a deliberate way to remove the approved access', async () => {
  const f = fixture({ send: async message => message.enabled ? { ok: false, message: 'private internal failure' } : null }); await f.ui.ready;
  assert.equal(await f.ui.enable(), false); assert.equal(f.state.preference, false);
  assert.equal(f.$('site-reminder-disable').disabled, false);
  assert.doesNotMatch(f.$('site-reminder-status').textContent, /private internal failure|On for/);
  assert.equal(await f.ui.disable(), true); assert.equal(f.state.origins.size, 0);
});

test('Turn off wins over a late permission grant and prevents a late enable request', async () => {
  const gate = deferred(), f = fixture({ request: () => gate.promise }); await f.ui.ready;
  const enabling = f.ui.enable(); const disabling = f.ui.disable();
  assert.equal(await f.ui.enable(), false, 'A new enable cannot overlap the final disable');
  assert.equal(f.calls.filter(call => call.action === 'message').length, 0);
  gate.resolve(true); assert.equal(await enabling, false); assert.equal(await disabling, true);
  assert.deepEqual(f.calls.filter(call => call.action === 'message').map(call => call.message.enabled), [false]);
  assert.equal(f.state.preference, false); assert.equal(f.state.origins.size, 0);
});

test('Turn off also waits for a dispatched enable before making its final background update', async () => {
  const gate = deferred(), f = fixture({ send: async message => { if (message.enabled) await gate.promise; } }); await f.ui.ready;
  const enabling = f.ui.enable(); await tick();
  assert.equal(f.calls.at(-1).message.enabled, true);
  const disabling = f.ui.disable(); gate.resolve();
  assert.equal(await enabling, false); assert.equal(await disabling, true);
  assert.deepEqual(f.calls.filter(call => call.action === 'message').map(call => call.message.enabled), [true, false]);
  assert.equal(f.state.preference, false); assert.equal(f.state.origins.size, 0);
  assert.match(f.$('site-reminder-status').textContent, /^Off/);
});

test('failed permission removal remains retryable without claiming access was removed', async () => {
  let attempts = 0;
  const f = fixture({ preference: true, origins: [...REMINDER_ORIGINS], remove: async () => ++attempts > 1 }); await f.ui.ready;
  assert.equal(await f.ui.disable(), false); assert.equal(f.state.preference, false);
  assert.equal(f.$('site-reminder-disable').disabled, false); assert.match(f.$('site-reminder-status').textContent, /could not remove/);
  assert.equal(await f.ui.disable(), true); assert.equal(f.state.origins.size, 0);
});

test('a no-op removal is successful when no reminder access remains after a cancelled grant', async () => {
  const gate = deferred(), f = fixture({ request: () => gate.promise, remove: async () => false }); await f.ui.ready;
  const enabling = f.ui.enable(), disabling = f.ui.disable(); gate.resolve(false);
  assert.equal(await enabling, false); assert.equal(await disabling, true);
  assert.equal(f.state.preference, false); assert.equal(f.state.origins.size, 0);
  assert.match(f.$('site-reminder-status').textContent, /^Off/);
  assert.doesNotMatch(f.$('site-reminder-status').textContent, /could not/);
});

test('synchronously invalidated extension APIs cannot reject or permanently lock Turn off', async () => {
  const f = fixture({ preference: true, origins: [...REMINDER_ORIGINS] }); await f.ui.ready;
  const send = f.api.runtime.sendMessage, remove = f.api.permissions.remove, contains = f.api.permissions.contains;
  const unavailable = () => { throw new Error('Fictional synchronous invalidated extension'); };
  f.api.runtime.sendMessage = unavailable; f.api.permissions.remove = unavailable; f.api.permissions.contains = unavailable;
  assert.equal(await f.ui.disable(), false);
  assert.match(f.$('site-reminder-status').textContent, /could not be fully turned off/);
  assert.equal(f.$('site-reminder-disable').disabled, false);
  f.api.runtime.sendMessage = send; f.api.permissions.remove = remove; f.api.permissions.contains = contains;
  assert.equal(await f.ui.disable(), true); assert.equal(f.state.origins.size, 0);
  assert.equal(f.state.preference, false);
});

test('permission revocation and stored changes refresh without silently requesting access', async () => {
  const f = fixture({ preference: true, origins: [...REMINDER_ORIGINS] }); await f.ui.ready;
  f.state.origins.delete(REMINDER_ORIGINS[0]); f.api.permissions.onRemoved.emit({ origins: [REMINDER_ORIGINS[0]] });
  await f.ui.refresh(); assert.doesNotMatch(f.$('site-reminder-status').textContent, /On for/);
  assert.match(f.$('site-reminder-status').textContent, /access is missing/);
  f.state.preference = false; f.api.storage.onChanged.emit({ [REMINDER_KEY]: { newValue: false } }, 'local');
  await f.ui.refresh(); assert.match(f.$('site-reminder-status').textContent, /^Off/);
  assert.deepEqual(f.calls, []);
  f.ui.dispose(); assert.equal(f.api.storage.onChanged.count, 0); assert.equal(f.api.permissions.onRemoved.count, 0);
});

test('missing extension APIs and read failures show safe recovery without prompting', async () => {
  const nodes = new Map(); const $ = id => { if (!nodes.has(id)) nodes.set(id, { textContent: '', disabled: false, addEventListener() {} }); return nodes.get(id); };
  const unavailable = createSiteReminderSettings({ document: { getElementById: $ }, api: null }); await unavailable.ready;
  assert.equal($('site-reminder-enable').disabled, true); assert.equal($('site-reminder-disable').disabled, true);
  assert.match($('site-reminder-status').textContent, /installed Chrome extension/);
  const f = fixture({ read: async () => { throw new Error('private path details'); } }); await f.ui.ready;
  assert.match(f.$('site-reminder-status').textContent, /could not be checked/); assert.doesNotMatch(f.$('site-reminder-status').textContent, /private path/);
  assert.deepEqual(f.calls, []);
});
