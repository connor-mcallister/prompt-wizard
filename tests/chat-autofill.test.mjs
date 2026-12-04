import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createChatAutofillService, AUTOFILL_PORT_NAME, MAX_AUTOFILL_CHARS } from '../extension/core/chat-autofill.js';
import { chatDestination } from '../extension/core/browser-handoff.js';

function event() {
  const listeners = new Set();
  return { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
    fire: (...args) => { for (const listener of [...listeners]) listener(...args); }, count: () => listeners.size };
}
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { resolve, promise }; };
const tick = () => new Promise(resolve => setImmediate(resolve));
async function until(check) {
  for (let i = 0; i < 100; i++) { if (check()) return; await tick(); }
  assert.fail('Expected autofill state did not arrive');
}
function fixture({ sender = {}, options = {}, create, execute, permission, initialUrl, status = 'complete' } = {}) {
  const calls = [], sent = [], onUpdated = event(), onRemoved = event(), onMessage = event(), onDisconnect = event();
  let url = initialUrl ?? 'https://chatgpt.com/', granted = true, disconnected = false;
  const api = {
    runtime: { id: 'test', getURL: path => `chrome-extension://test/${path}` },
    permissions: { contains: async info => { calls.push(['permission', info]); return permission ? permission(info) : granted; } },
    tabs: { onUpdated, onRemoved,
      create: async info => { calls.push(['create', info]); return create ? create(info) : { id: 7 }; },
      get: async id => { calls.push(['get', id]); return { id, url, status }; } },
    scripting: { executeScript: async info => {
      calls.push(['execute', info]);
      if (execute) return execute(info);
      return [{ result: { ok: true, code: info.func.name === 'prepareComposer' ? 'READY'
        : info.func.name === 'commitComposer' ? 'FILLED' : 'CANCELLED' } }];
    } },
  };
  const port = { name: AUTOFILL_PORT_NAME,
    sender: { id: 'test', url: 'chrome-extension://test/wizard.html?sourceTabId=4', frameId: 0, ...sender },
    onMessage, onDisconnect, postMessage: message => sent.push(message),
    disconnect: () => { disconnected = true; onDisconnect.fire(); } };
  const service = createChatAutofillService(api, { tokenFactory: () => 'opaque-token', ...options });
  const attached = service.attach(port);
  return { api, service, port, attached, calls, sent, onUpdated, onRemoved,
    setUrl: value => { url = value; }, revoke: () => { granted = false; },
    disconnected: () => disconnected, message: message => onMessage.fire(message),
    prepare: (id = 'request-1', destinationId = 'chatgpt') => onMessage.fire({ type: 'PREPARE', requestId: id, destinationId }),
    commit: (text = '  Exact prompt.\nKeep every line.  ', id = 'request-1') => onMessage.fire({ type: 'COMMIT', requestId: id, text }),
    ready: () => until(() => sent.some(item => item.type === 'READY')),
    result: () => until(() => sent.some(item => item.type === 'RESULT')),
    executions: name => calls.filter(([kind, info]) => kind === 'execute' && info.func.name === name).map(([, info]) => info),
  };
}

test('only an authenticated top-level wizard port can start autofill', async () => {
  for (const sender of [{ id: 'other' }, { url: 'https://chatgpt.com/' }, { url: 'chrome-extension://test/api-setup.html' }, { frameId: 3 }]) {
    const f = fixture({ sender });
    assert.equal(f.attached, false); assert.equal(f.disconnected(), true);
    f.prepare(); await tick(); assert.deepEqual(f.calls, []);
  }
  const f = fixture(); f.service.close();
  const other = { ...f.port, name: 'unrelated-feature', disconnect() { assert.fail('Other feature ports must be left alone'); } };
  assert.equal(f.service.attach(other), false);
});

test('prepare opens only fixed URL and probes without receiving prompt; commit uses exact text in frame zero', async () => {
  const f = fixture(); f.prepare(); await f.ready();
  assert.deepEqual(f.calls.find(([kind]) => kind === 'create')[1], { url: chatDestination('chatgpt').url, active: true });
  const probe = f.executions('prepareComposer')[0];
  assert.deepEqual(probe.target, { tabId: 7, frameIds: [0] }); assert.equal(probe.world, 'ISOLATED');
  assert.deepEqual(probe.args, [[...chatDestination('chatgpt').composerSelectors], 'opaque-token', 15000]);
  assert.equal(f.executions('commitComposer').length, 0);
  assert.deepEqual(f.sent, [{ type: 'OPENED', requestId: 'request-1', opened: true }, { type: 'READY', requestId: 'request-1', opened: true }]);
  const text = '  Preserve this prompt.\n\nAnd this exact spacing.  ';
  f.commit(text); await f.result();
  assert.deepEqual(f.executions('commitComposer')[0].args, [text, [...chatDestination('chatgpt').composerSelectors], 'opaque-token']);
  assert.deepEqual(f.sent.at(-1), { type: 'RESULT', requestId: 'request-1', ok: true, filled: true, opened: true, code: 'FILLED' });
  assert.equal(JSON.stringify(f.sent).includes(text), false, 'Never echo prompt in worker statuses');
  assert.equal(f.onUpdated.count(), 0); assert.equal(f.onRemoved.count(), 0);
  f.service.close();
});

test('malformed and arbitrary destinations cannot open a tab or accept text during prepare', async () => {
  for (const data of [{ destinationId: 'https://attacker.example/' }, { destinationId: '__proto__' }, { text: 'private text' }, { url: 'https://attacker.example/' }]) {
    const f = fixture(); f.message({ type: 'PREPARE', requestId: 'id', destinationId: 'chatgpt', ...data }); await f.result();
    assert.equal(f.sent.at(-1).code, 'INVALID_REQUEST'); assert.equal(f.calls.length, 0); f.service.close();
  }
});

test('permission refusal opens nothing and never injects', async () => {
  const f = fixture({ permission: async () => false }); f.prepare(); await f.result();
  assert.equal(f.sent.at(-1).code, 'PERMISSION_DENIED'); assert.equal(f.sent.at(-1).opened, false);
  assert.equal(f.calls.filter(([kind]) => kind === 'create' || kind === 'execute').length, 0); f.service.close();
});

test('opening failure is an explicit unfilled result, not success', async () => {
  const f = fixture({ create: async () => { throw new Error('private browser error'); } }); f.prepare(); await f.result();
  assert.deepEqual(f.sent.at(-1), { type: 'RESULT', requestId: 'request-1', ok: false, filled: false, opened: false, code: 'OPEN_FAILED' });
  assert.equal(JSON.stringify(f.sent).includes('private'), false); f.service.close();
});

test('load timeout cancels and removes listeners instead of probing late', async () => {
  const f = fixture({ status: 'loading', options: { loadTimeoutMs: 10 } }); f.prepare();
  await new Promise(resolve => setTimeout(resolve, 25)); await f.result();
  assert.equal(f.sent.at(-1).code, 'LOAD_TIMEOUT'); assert.equal(f.executions('prepareComposer').length, 0);
  assert.equal(f.onUpdated.count(), 0); assert.equal(f.onRemoved.count(), 0); f.service.close();
});

test('a closed loading tab fails without preparing a composer', async () => {
  const f = fixture({ status: 'loading' }); f.prepare(); await until(() => f.onRemoved.count() > 0);
  f.onRemoved.fire(7); await f.result(); assert.equal(f.sent.at(-1).code, 'TAB_CLOSED');
  assert.equal(f.executions('prepareComposer').length, 0); f.service.close();
});

test('redirects, existing conversations and credentials cannot receive the probe', async () => {
  for (const initialUrl of ['https://attacker.example/', 'https://chatgpt.com/c/existing-thread', 'https://chatgpt.com/auth/login', 'https://user:pass@chatgpt.com/']) {
    const f = fixture({ initialUrl }); f.prepare(); await f.result();
    assert.equal(f.sent.at(-1).code, 'PAGE_CHANGED'); assert.equal(f.executions('prepareComposer').length, 0); f.service.close();
  }
});

test('unsafe composer result is preserved as an unfilled fallback and unknown errors are sanitized', async () => {
  for (const [code, expected] of [['NONEMPTY_COMPOSER', 'NONEMPTY_COMPOSER'], ['AMBIGUOUS_COMPOSER', 'AMBIGUOUS_COMPOSER'], ['USER_INTERACTION', 'USER_INTERACTION'], ['private prompt here', 'AUTOFILL_UNAVAILABLE']]) {
    const f = fixture({ execute: async info => [{ result: info.func.name === 'prepareComposer' ? { ok: false, code } : { ok: true, code: 'CANCELLED' } }] });
    f.prepare(); await f.result(); assert.equal(f.sent.at(-1).code, expected); assert.equal(f.sent.at(-1).filled, false);
    assert.equal(f.executions('commitComposer').length, 0); f.service.close();
  }
});

test('changed destination URL and revoked access after READY prevent commit', async () => {
  for (const change of [f => f.setUrl('https://chatgpt.com/c/new-thread'), f => f.revoke()]) {
    const f = fixture(); f.prepare(); await f.ready(); change(f); f.commit(); await f.result();
    assert.ok(['PAGE_CHANGED', 'PERMISSION_DENIED'].includes(f.sent.at(-1).code));
    assert.equal(f.executions('commitComposer').length, 0); f.service.close();
  }
});

test('reload and tab navigation while READY invalidate the prepared document', async () => {
  const f = fixture(); f.prepare(); await f.ready(); f.onUpdated.fire(7, { status: 'loading' }); await f.result();
  assert.equal(f.sent.at(-1).code, 'PAGE_CHANGED'); f.commit(); await tick(); assert.equal(f.executions('commitComposer').length, 0); f.service.close();
});

test('empty/oversized commit and extra request fields are refused', async () => {
  for (const data of [{ text: '' }, { text: ' \n ' }, { text: 'x'.repeat(MAX_AUTOFILL_CHARS + 1) }, { text: 'ok', selectors: ['textarea'] }]) {
    const f = fixture(); f.prepare(); await f.ready(); f.message({ type: 'COMMIT', requestId: 'request-1', ...data }); await f.result();
    assert.equal(f.sent.at(-1).code, 'INVALID_REQUEST'); assert.equal(f.executions('commitComposer').length, 0); f.service.close();
  }
});

test('out-of-order and mismatched messages cannot commit; one port permits one operation', async () => {
  const f = fixture(); f.commit(); f.prepare(); f.prepare(); await f.ready();
  f.commit('old', 'another-id'); await tick(); assert.equal(f.executions('commitComposer').length, 0);
  f.commit(); f.commit(); await f.result();
  assert.equal(f.executions('commitComposer').length, 1);
  f.prepare('new-id'); f.commit('stale', 'new-id'); await tick();
  assert.equal(f.calls.filter(([kind]) => kind === 'create').length, 1); f.service.close();
});

test('cancel during delayed tab creation never prepares or fills the late tab', async () => {
  const gate = deferred(), f = fixture({ create: () => gate.promise });
  f.prepare(); await until(() => f.calls.some(([kind]) => kind === 'create'));
  f.message({ type: 'CANCEL', requestId: 'request-1' }); await f.result(); gate.resolve({ id: 7 }); await tick(); await tick();
  assert.equal(f.sent.at(-1).code, 'CANCELLED'); assert.equal(f.executions('prepareComposer').length, 0);
  assert.equal(f.executions('commitComposer').length, 0); assert.ok(f.executions('cancelComposer').length > 0); f.service.close();
});

test('disconnect during probe retires state and cleans again after the late probe returns', async () => {
  const gate = deferred(), f = fixture({ execute: info => info.func.name === 'prepareComposer' ? gate.promise : Promise.resolve([{ result: { ok: true, code: 'CANCELLED' } }]) });
  f.prepare(); await until(() => f.executions('prepareComposer').length > 0); f.port.disconnect();
  gate.resolve([{ result: { ok: true, code: 'READY' } }]); await tick(); await tick();
  assert.deepEqual(f.sent, [{ type: 'OPENED', requestId: 'request-1', opened: true }]); assert.equal(f.executions('commitComposer').length, 0);
  assert.ok(f.executions('cancelComposer').length >= 2); assert.equal(f.onUpdated.count(), 0); assert.equal(f.onRemoved.count(), 0);
});

test('cancel while READY invalidates the token and cannot be revived by a late commit', async () => {
  const f = fixture(); f.prepare(); await f.ready(); f.message({ type: 'CANCEL', requestId: 'request-1' }); await f.result();
  f.commit(); await tick(); assert.equal(f.sent.at(-1).code, 'CANCELLED'); assert.equal(f.executions('commitComposer').length, 0); f.service.close();
});

test('READY expires rather than leaving a prepared page indefinitely', async () => {
  const f = fixture({ options: { approvalTimeoutMs: 10 } }); f.prepare(); await f.ready();
  await new Promise(resolve => setTimeout(resolve, 25)); await f.result();
  assert.equal(f.sent.at(-1).code, 'APPROVAL_TIMEOUT'); f.commit(); await tick(); assert.equal(f.executions('commitComposer').length, 0); f.service.close();
});

test('non-acceptance after writing never reports FILLED, and private errors are not exposed', async () => {
  const f = fixture({ execute: async info => {
    if (info.func.name === 'prepareComposer') return [{ result: { ok: true, code: 'READY' } }];
    if (info.func.name === 'commitComposer') return [{ result: { ok: false, code: 'NOT_ACCEPTED' } }];
    return [{ result: { ok: true, code: 'CANCELLED' } }];
  } });
  f.prepare(); await f.ready(); f.commit(); await f.result();
  assert.equal(f.sent.at(-1).code, 'NOT_ACCEPTED'); assert.equal(f.sent.at(-1).filled, false); f.service.close();
});

test('background integrates the dedicated port without replacing capture or reminder messages', async () => {
  const source = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
  assert.match(source, /onConnect\?\.addListener\(port => autofill\.attach\(port\)\)/);
  assert.match(source, /handleCapture\(message, sender\)/); assert.match(source, /handleSiteReminder\(message, sender, chrome, reminder\)/);
});
