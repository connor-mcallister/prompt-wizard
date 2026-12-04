import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createSiteReminderManager, REMINDER_KEY, REMINDER_ORIGINS, REMINDER_SCRIPT_ID, isReminderUrl } from '../extension/core/site-reminder.js';
import { handleSiteReminder } from '../extension/background.js';

const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function fixture({ enabled = false, granted = REMINDER_ORIGINS, registration = [], register, execute } = {}) {
  const data = { [REMINDER_KEY]: enabled, unrelatedPreference: 'preserved' }, grants = new Set(granted), calls = [];
  let scripts = structuredClone(registration);
  const matchingTabs = [{ id: 4, url: 'https://chatgpt.com/c/fictional' }, { id: 9, url: 'https://gemini.google.com/app/fictional' },
    { id: 13, url: 'https://chatgpt.com.attacker.invalid/' }];
  const api = {
    runtime: { id: 'unit-test', getURL: path => `chrome-extension://unit-test/${path}` },
    storage: { local: {
      get: async key => ({ [key]: data[key] }),
      set: async value => { calls.push(['store', structuredClone(value)]); Object.assign(data, value); },
    } },
    permissions: {
      contains: async value => value.origins.every(origin => grants.has(origin)),
      request: async () => { throw new Error('Manager must never request access'); },
    },
    scripting: {
      getRegisteredContentScripts: async () => structuredClone(scripts),
      unregisterContentScripts: async value => { calls.push(['unregister', value]); scripts = []; },
      registerContentScripts: async value => { calls.push(['register', structuredClone(value)]); if (register) await register(); scripts = structuredClone(value); },
      executeScript: async value => { calls.push(['inject', value]); if (execute) await execute(); },
    },
    tabs: {
      query: async options => { calls.push(['query', options]); return options.url ? matchingTabs
        : [{ id: 4 }, { id: 9 }, { id: 42, get url() { throw new Error('Cleanup must not read unrelated tab URLs'); } }]; },
      sendMessage: async (id, message, options) => { calls.push(['remove', { id, message, options }]); },
      create: async value => { calls.push(['open', value]); return { id: 100 }; },
    },
  };
  return { api, manager: createSiteReminderManager(api), data, grants, calls, scripts: () => scripts };
}
const wizard = { id: 'unit-test', url: 'chrome-extension://unit-test/wizard.html?sourceTabId=4' };
const webpage = { id: 'unit-test', frameId: 0, url: 'https://chatgpt.com/c/fictional', tab: { id: 4, url: 'https://chatgpt.com/c/fictional' } };

test('reminder origin scope preserves its seven canonical HTTPS hosts on upgrade without adding Grok', () => {
  assert.equal(REMINDER_ORIGINS.length, 7); assert.ok(Object.isFrozen(REMINDER_ORIGINS));
  assert.equal(REMINDER_ORIGINS.includes('https://grok.com/*'), false);
  for (const origin of REMINDER_ORIGINS) { assert.match(origin, /^https:\/\/[^*]+\/\*$/); assert.equal(isReminderUrl(origin.replace('*', 'new')), true); }
  for (const url of ['https://chatgpt.com.attacker.invalid/', 'http://chatgpt.com/', 'https://example.com/', 'chrome-extension://unit-test/wizard.html']) assert.equal(isReminderUrl(url), false);
});

test('default-off startup neither registers nor queries tabs, writes preferences or requests permissions', async () => {
  const f = fixture(); assert.equal((await f.manager.sync()).enabled, false);
  assert.deepEqual(f.calls, []); assert.deepEqual(f.scripts(), []);
});

test('explicit opt-in registers only the fixed top-frame idle script and injects matching existing tabs', async () => {
  const f = fixture(); const state = await f.manager.setEnabled(true);
  assert.equal(state.enabled, true); assert.deepEqual(state.grantedOrigins, [...REMINDER_ORIGINS]);
  assert.deepEqual(f.scripts(), [{ id: REMINDER_SCRIPT_ID, matches: [...REMINDER_ORIGINS], js: ['site-reminder.js'],
    allFrames: false, runAt: 'document_idle', persistAcrossSessions: true }]);
  assert.deepEqual(f.calls.filter(([type]) => type === 'inject').map(([, value]) => value),
    [4, 9].map(tabId => ({ target: { tabId, frameIds: [0] }, files: ['site-reminder.js'] })));
  assert.equal(f.data[REMINDER_KEY], true); assert.equal(f.data.unrelatedPreference, 'preserved');
  assert.ok(f.calls.filter(([type]) => type === 'store').every(([, value]) => Object.keys(value).length === 1 && typeof value[REMINDER_KEY] === 'boolean'));
});

test('steady enabled sync and widget status do not repeatedly inject or query pages', async () => {
  const f = fixture(); await f.manager.setEnabled(true); f.calls.length = 0;
  assert.equal((await f.manager.status()).enabled, true); assert.equal((await f.manager.sync()).enabled, true);
  assert.deepEqual(f.calls, []);
  assert.deepEqual(await handleSiteReminder({ type: 'GET_SITE_REMINDER_STATUS' }, webpage, f.api, f.manager), { ok: true, enabled: true });
  assert.deepEqual(f.calls, []);
});

test('disable unregisters and removes existing widgets using IDs only while preserving unrelated settings', async () => {
  const f = fixture(); await f.manager.setEnabled(true); f.calls.length = 0;
  assert.equal((await f.manager.setEnabled(false)).enabled, false); assert.deepEqual(f.scripts(), []);
  assert.equal(f.data[REMINDER_KEY], false); assert.equal(f.data.unrelatedPreference, 'preserved');
  assert.deepEqual(f.calls.find(([kind]) => kind === 'query'), ['query', {}]);
  const removals = f.calls.filter(([kind]) => kind === 'remove').map(([, value]) => value);
  assert.deepEqual(removals.map(value => value.id), [4, 9, 42]);
  assert.ok(removals.every(value => value.message.type === 'REMOVE_SITE_REMINDER' && value.options.frameId === 0));
  assert.equal(f.calls.some(([kind]) => kind === 'inject'), false);
});

test('missing or revoked site access clears the saved opt-in and cannot revive when grants return', async () => {
  const f = fixture(); await f.manager.setEnabled(true); f.grants.delete(REMINDER_ORIGINS[0]);
  assert.equal((await f.manager.sync({ cleanup: true })).enabled, false);
  assert.equal(f.data[REMINDER_KEY], false); assert.deepEqual(f.scripts(), []);
  f.grants.add(REMINDER_ORIGINS[0]); f.calls.length = 0;
  assert.equal((await f.manager.sync()).enabled, false); assert.deepEqual(f.calls, []);
  const denied = fixture({ enabled: true, granted: REMINDER_ORIGINS.slice(1) });
  assert.equal((await denied.manager.setEnabled(true)).enabled, false);
  assert.equal(denied.data[REMINDER_KEY], false); assert.deepEqual(denied.scripts(), []);
});

test('a later disable retires a pending registration and its content-script mount status', async () => {
  const entered = deferred(), gate = deferred();
  const f = fixture({ register: async () => { entered.resolve(); await gate.promise; } });
  const enable = f.manager.setEnabled(true); await entered.promise;
  const disable = f.manager.setEnabled(false);
  assert.equal((await f.manager.status()).enabled, false, 'A late-mounted content script must see the new disabled intent');
  gate.resolve(); await enable; await disable;
  assert.equal(f.data[REMINDER_KEY], false); assert.deepEqual(f.scripts(), []);
  assert.equal(f.calls.some(([kind]) => kind === 'inject'), false);
});

test('registration failure rolls opt-in back to off and leaves no retrying page script', async () => {
  const f = fixture({ register: async () => { throw new Error('Fictional registration failure'); } });
  await assert.rejects(f.manager.setEnabled(true), /Fictional/);
  assert.equal(f.data[REMINDER_KEY], false); assert.deepEqual(f.scripts(), []);
  assert.equal((await f.manager.status()).enabled, false);
});

test('only the own wizard can configure reminders, with a strict boolean', async () => {
  const f = fixture();
  for (const sender of [webpage, { ...wizard, id: 'another-extension' }, { ...wizard, url: 'chrome-extension://unit-test/api-setup.html' }, { ...wizard, url: 'https://chatgpt.com/' }]) {
    assert.equal((await handleSiteReminder({ type: 'SET_SITE_REMINDER', enabled: true }, sender, f.api, f.manager)).ok, false);
  }
  assert.equal((await handleSiteReminder({ type: 'SET_SITE_REMINDER', enabled: 'true' }, wizard, f.api, f.manager)).ok, false);
  assert.deepEqual(f.calls, []);
  assert.equal((await handleSiteReminder({ type: 'SET_SITE_REMINDER', enabled: true }, wizard, f.api, f.manager)).enabled, true);
});

test('reminder opening uses its authenticated source tab only and never executes capture', async () => {
  const f = fixture(); await f.manager.setEnabled(true); f.calls.length = 0;
  assert.deepEqual(await handleSiteReminder({ type: 'OPEN_LIBRARIAN', sourceTabId: 999 }, webpage, f.api, f.manager), { ok: true });
  assert.deepEqual(f.calls, [['open', { url: 'chrome-extension://unit-test/wizard.html?sourceTabId=4' }]]);
});

test('spoofed, subframe, unsupported, mismatched and disabled reminder senders cannot open tabs', async () => {
  const f = fixture(); await f.manager.setEnabled(true); f.calls.length = 0;
  for (const sender of [{ ...webpage, id: 'other' }, { ...webpage, frameId: 1 }, { ...webpage, tab: { id: 5, url: 'https://example.com/' } },
    { ...webpage, url: 'https://chatgpt.com.attacker.invalid/' }, { ...webpage, tab: { id: 4, url: 'https://gemini.google.com/' } }, wizard]) {
    assert.equal((await handleSiteReminder({ type: 'OPEN_LIBRARIAN' }, sender, f.api, f.manager)).ok, false);
  }
  assert.deepEqual(f.calls, []); await f.manager.setEnabled(false); f.calls.length = 0;
  assert.equal((await handleSiteReminder({ type: 'OPEN_LIBRARIAN' }, webpage, f.api, f.manager)).code, 'REMINDER_DISABLED');
  assert.deepEqual(f.calls, []);
});

test('actual permission-revocation listener retires access immediately without affecting model-site permissions', async () => {
  const f = fixture();
  const event = () => { const listeners = []; return { addListener: fn => listeners.push(fn), emit: value => listeners.forEach(fn => fn(value)) }; };
  f.api.action = { onClicked: event() };
  Object.assign(f.api.runtime, { onMessage: event(), onInstalled: event(), onStartup: event() });
  Object.assign(f.api.permissions, { onAdded: event(), onRemoved: event() });
  f.api.storage.onChanged = event();
  const source = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
  const binding = source.slice(source.indexOf("if (typeof chrome !== 'undefined'"));
  vm.runInNewContext(binding, { chrome: f.api, createSiteReminderManager: () => f.manager, createChatAutofillService: () => ({ attach() {} }), REMINDER_KEY, REMINDER_ORIGINS,
    openWizard() {}, handleCapture() {}, handleSiteReminder });
  await f.manager.setEnabled(true);
  f.api.permissions.onRemoved.emit({ origins: ['https://huggingface.co/*'] });
  await f.manager.sync(); assert.equal((await f.manager.status()).enabled, true);
  // Model a revoke event whose permission was restored before queued work ran.
  f.api.permissions.onRemoved.emit({ origins: [REMINDER_ORIGINS[0]] });
  assert.equal((await f.manager.status()).enabled, false);
  await f.manager.sync(); assert.equal(f.data[REMINDER_KEY], false); assert.deepEqual(f.scripts(), []);
});
