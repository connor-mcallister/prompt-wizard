import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatAutofillClient } from '../extension/core/chat-autofill-client.js';

function event() {
  const listeners = new Set();
  return { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
    fire: value => { for (const listener of [...listeners]) listener(value); }, count: () => listeners.size };
}
function fixture({ connectError = false, postError = false, timeoutMs = 1000 } = {}) {
  const sent = [], connections = [], onMessage = event(), onDisconnect = event();
  let current = true, disconnects = 0, lastErrorReads = 0;
  const controller = new AbortController();
  const port = { onMessage, onDisconnect,
    postMessage(message) { if (postError) throw new Error('private transport details'); sent.push(message); },
    disconnect() { disconnects++; onDisconnect.fire(); } };
  const runtime = { connect(options) {
    connections.push(options); if (connectError) throw new Error('private connection details'); return port;
  }, get lastError() { lastErrorReads++; return undefined; } };
  const client = createChatAutofillClient({ runtime, timeoutMs, newId: () => 'request_1' });
  const text = '  Preserve this exact preview.\n\nIncluding its whitespace.  ';
  return { sent, connections, onMessage, onDisconnect, controller, client, port, runtime, text,
    disconnects: () => disconnects, lastErrorReads: () => lastErrorReads,
    stale: () => { current = false; },
    begin: (options = {}) => client.fill({ destinationId: 'chatgpt', text, isCurrent: () => current, signal: controller.signal, ...options }),
    message: data => onMessage.fire({ requestId: 'request_1', ...data }),
    ready: () => onMessage.fire({ type: 'READY', requestId: 'request_1', opened: true }),
    result: (data = {}) => onMessage.fire({ type: 'RESULT', requestId: 'request_1', ok: true, filled: true, code: 'FILLED', opened: true, ...data }),
  };
}

test('client sends no prompt in PREPARE and commits the exact preview only after READY', async () => {
  const f = fixture(), promise = f.begin();
  assert.deepEqual(f.connections, [{ name: 'prompt-wizard-autofill-v1' }]);
  assert.deepEqual(f.sent, [{ type: 'PREPARE', destinationId: 'chatgpt', requestId: 'request_1' }]);
  assert.equal(JSON.stringify(f.sent).includes(f.text), false);
  f.ready(); assert.deepEqual(f.sent[1], { type: 'COMMIT', requestId: 'request_1', text: f.text });
  f.result(); assert.deepEqual(await promise, { ok: true, filled: true, opened: true, code: 'FILLED' });
  assert.equal(f.disconnects(), 1); assert.equal(f.onMessage.count(), 0); assert.equal(f.onDisconnect.count(), 0);
});

test('invalid destination, empty/oversized preview or missing current approval never connects', async () => {
  for (const options of [{ destinationId: 'https://attacker.example/' }, { text: '' }, { text: ' \n ' }, { text: 'x'.repeat(30001) }]) {
    const f = fixture(); assert.equal((await f.begin(options)).code, 'INVALID_REQUEST'); assert.deepEqual(f.connections, []);
  }
  const f = fixture(); f.stale(); assert.equal((await f.begin()).code, 'CANCELLED'); assert.deepEqual(f.connections, []);
  const client = createChatAutofillClient({ runtime: null });
  assert.equal((await client.fill({ destinationId: 'grok', text: 'Valid preview', isCurrent: () => true })).code, 'UNAVAILABLE');
});

test('stale preview at READY sends cancellation instead of private prompt', async () => {
  const f = fixture(), promise = f.begin();
  f.message({ type: 'OPENED', opened: true }); f.stale(); f.ready();
  assert.deepEqual(await promise, { ok: false, filled: false, opened: true, code: 'CANCELLED' });
  assert.deepEqual(f.sent.map(item => item.type), ['PREPARE', 'CANCEL']);
  assert.equal(JSON.stringify(f.sent).includes(f.text), false);
});

test('currentness callback failures fail closed before starting and before committing', async () => {
  const f = fixture(); assert.equal((await f.begin({ isCurrent: () => { throw new Error('private'); } })).code, 'CANCELLED');
  let good = true;
  const g = fixture(), promise = g.begin({ isCurrent: () => { if (!good) throw new Error('private'); return true; } });
  good = false; g.ready(); assert.equal((await promise).code, 'CANCELLED');
  assert.equal(g.sent.filter(item => item.type === 'COMMIT').length, 0);
});

test('a signal already aborted cannot start even when the currentness callback returns true', async () => {
  const f = fixture(); f.controller.abort();
  assert.equal((await f.begin({ isCurrent: () => true })).code, 'CANCELLED'); assert.equal(f.connections.length, 0);
});

test('close/abort during preparation cancels and detaches both port listeners', async () => {
  const f = fixture(), promise = f.begin(); f.controller.abort();
  assert.deepEqual(await promise, { ok: false, filled: false, opened: false, code: 'CANCELLED' });
  assert.deepEqual(f.sent.map(item => item.type), ['PREPARE', 'CANCEL']);
  assert.equal(f.disconnects(), 1); assert.equal(f.onMessage.count(), 0); assert.equal(f.onDisconnect.count(), 0);
  f.ready(); f.result(); assert.equal(f.sent.length, 2, 'Late messages cannot revive a closed operation');
});

test('abort after commit retires the request without claiming inserted text was removed', async () => {
  const f = fixture(), promise = f.begin(); f.ready(); f.controller.abort();
  const result = await promise;
  assert.equal(result.code, 'CANCELLED'); assert.equal(result.filled, false); assert.equal(result.opened, true);
  assert.deepEqual(f.sent.map(item => item.type), ['PREPARE', 'COMMIT', 'CANCEL']);
  f.result(); assert.equal(f.disconnects(), 1);
});

test('mismatched IDs cannot trigger commit, success, or opened state', async () => {
  const f = fixture(), promise = f.begin();
  f.message({ type: 'READY', requestId: 'old_request', opened: true });
  f.message({ type: 'RESULT', requestId: 'old_request', ok: true, filled: true, opened: true, code: 'FILLED' });
  assert.equal(f.sent.length, 1); f.controller.abort();
  assert.equal((await promise).opened, false);
});

test('duplicate READY commits once and duplicate RESULT cannot change a finished request', async () => {
  const f = fixture(), promise = f.begin(); f.ready(); f.ready();
  assert.equal(f.sent.filter(item => item.type === 'COMMIT').length, 1);
  f.result(); f.result({ ok: false, filled: false, code: 'NOT_ACCEPTED' });
  assert.equal((await promise).filled, true); assert.equal(f.disconnects(), 1);
});

test('a success result before commit is not trusted as filled', async () => {
  const f = fixture(), promise = f.begin(); f.result();
  const result = await promise; assert.equal(result.filled, false); assert.equal(result.ok, false);
  assert.equal(result.code, 'UNAVAILABLE'); assert.equal(f.sent.filter(item => item.type === 'COMMIT').length, 0);
});

test('an inconsistent success response cannot claim a confirmed fill', async () => {
  for (const data of [{ ok: false }, { filled: false }, { code: 'NOT_ACCEPTED' }]) {
    const f = fixture(), promise = f.begin(); f.ready(); f.result(data);
    const result = await promise; assert.equal(result.ok, false); assert.equal(result.filled, false);
  }
});

test('stale source after commit discards even an apparently successful result', async () => {
  const f = fixture(), promise = f.begin(); f.ready(); f.stale(); f.result();
  assert.equal((await promise).code, 'CANCELLED'); assert.equal(f.sent.at(-1).type, 'CANCEL');
});

test('disconnect consumes Chrome lastError and preserves known opened progress', async () => {
  const f = fixture(), promise = f.begin(); f.message({ type: 'OPENED', opened: true }); f.onDisconnect.fire();
  assert.deepEqual(await promise, { ok: false, filled: false, opened: true, code: 'UNAVAILABLE' });
  assert.equal(f.lastErrorReads(), 1); assert.equal(f.onMessage.count(), 0);
});

test('transport failures do not expose raw errors and clean up', async () => {
  for (const options of [{ connectError: true }, { postError: true }]) {
    const f = fixture(options), result = await f.begin();
    assert.equal(result.code, 'UNAVAILABLE'); assert.equal(JSON.stringify(result).includes('private'), false);
    assert.equal(f.onMessage.count(), 0); assert.equal(f.onDisconnect.count(), 0);
  }
});

test('timeout sends CANCEL, disconnects, and preserves known tab-opening state', async () => {
  const f = fixture({ timeoutMs: 10 }), promise = f.begin(); f.message({ type: 'OPENED', opened: true });
  const result = await promise; assert.equal(result.code, 'LOAD_TIMEOUT'); assert.equal(result.opened, true);
  assert.deepEqual(f.sent.map(item => item.type), ['PREPARE', 'CANCEL']);
  assert.equal(f.disconnects(), 1); assert.equal(f.onMessage.count(), 0);
});

test('unknown worker codes are sanitized and no prompt is echoed in the result', async () => {
  const f = fixture(), promise = f.begin(); f.ready();
  f.result({ ok: false, filled: false, code: 'private upstream message', text: f.text });
  const result = await promise; assert.equal(result.code, 'UNAVAILABLE');
  assert.equal(JSON.stringify(result).includes(f.text), false); assert.equal(JSON.stringify(result).includes('private'), false);
});
