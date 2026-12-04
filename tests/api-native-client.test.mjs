import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeCompanion, COMPANION_HOST, companionError, geminiModelId } from '../extension/core/native-companion.js';

const ID = '95fa1081-0204-4be6-8704-d6f472cff8ef';
const status = () => ({ connections: [{ id: 'personal-1', provider: 'hicap', label: 'My Hicap', model: 'claude-sonnet-4' }], usage: { used: 0, limit: 20, day: '2026-11-27' }, policyVersion: '1' });
function fixture({ allowed = true, requestAllowed = true, reply = status() } = {}) {
  const sent = [], requested = [], connected = [], listeners = { message: [], disconnect: [] }; let disconnected = 0, timer;
  const runtime = { connectNative(host) { connected.push(host); return {
    postMessage(message) { sent.push(message); }, disconnect() { disconnected++; },
    onMessage: { addListener(fn) { listeners.message.push(fn); } }, onDisconnect: { addListener(fn) { listeners.disconnect.push(fn); } },
  }; } };
  const permissions = { async contains() { return allowed; }, async request(value) { requested.push(value); return requestAllowed; } };
  const client = createNativeCompanion({ runtime, permissions, newId: () => ID, setTimer: fn => { timer = fn; return 1; }, clearTimer: () => {} });
  const answer = data => listeners.message.forEach(fn => fn({ version: 1, id: ID, ok: true, data: data ?? reply }));
  return { client, sent, requested, connected, listeners, answer, runtime, tick: () => timer(), disconnected: () => disconnected };
}

test('no native operation or permission request occurs during construction; permission is deliberately requested', async () => {
  const f = fixture(); assert.deepEqual(f.connected, []); assert.deepEqual(f.requested, []);
  assert.equal(await f.client.requestAccess(), true);
  assert.deepEqual(f.requested, [{ permissions: ['nativeMessaging'] }]); assert.deepEqual(f.connected, []);
  const denied = fixture({ allowed: false });
  await assert.rejects(denied.client.status(), /Allow the optional/); assert.deepEqual(denied.sent, []);
});

test('only narrow status/configure/remove fields are sent and returned secrets are discarded', async () => {
  for (const action of ['status', 'configure', 'remove']) {
    const data = status(); data.secret = 'must-not-return'; data.connections[0].apiKey = 'must-not-return';
    const f = fixture({ reply: data });
    const promise = action === 'status' ? f.client.status() : action === 'configure' ? f.client.configure({ connectionId: 'personal-1', key: 'must-not-send' }) : f.client.remove('personal-1');
    await new Promise(resolve => setImmediate(resolve)); f.answer(); const result = await promise;
    assert.equal(f.connected[0], COMPANION_HOST); assert.ok(!JSON.stringify(f.sent).includes('must-not-send'));
    assert.ok(!JSON.stringify(result).includes('must-not-return')); assert.equal(f.disconnected(), 1);
    assert.deepEqual(Object.keys(f.sent[0]).sort(), ['version', 'id', 'action', ...(action === 'status' ? [] : ['connectionId'])].sort());
  }
});

test('forged response identities and native error details are rejected without leaking native diagnostics', async () => {
  const f = fixture(); const pending = f.client.status(); await new Promise(resolve => setImmediate(resolve));
  f.listeners.message[0]({ version: 1, id: 'wrong-id', ok: true, data: status() });
  await assert.rejects(pending, /unexpected reply/);
  const failed = fixture(); const request = failed.client.status(); await new Promise(resolve => setImmediate(resolve));
  failed.listeners.message[0]({ version: 1, id: ID, ok: false, error: { code: 'authentication', message: 'Bearer real-secret' } });
  await assert.rejects(request, error => { assert.ok(!error.message.includes('real-secret')); return error.code === 'authentication'; });
});

test('disconnect/timeout/cancel all close a native port and permit a fresh next action', async () => {
  for (const reason of ['disconnect', 'timeout', 'cancel']) {
    const f = fixture(), controller = new AbortController();
    const pending = f.client.status({ signal: controller.signal }); await new Promise(resolve => setImmediate(resolve));
    if (reason === 'disconnect') { f.runtime.lastError = { message: 'private native diagnostic' }; f.listeners.disconnect[0](); }
    if (reason === 'timeout') f.tick();
    if (reason === 'cancel') controller.abort();
    await assert.rejects(pending, error => { assert.ok(!error.message.includes('private')); return true; });
    assert.equal(f.disconnected(), 1);
    const next = f.client.status(); await new Promise(resolve => setImmediate(resolve)); f.answer(); assert.equal((await next).connections.length, 1);
  }
});

test('pre-aborted or simultaneous calls do not create extra native messages', async () => {
  const f = fixture(), controller = new AbortController(); controller.abort();
  await assert.rejects(f.client.status({ signal: controller.signal }), /Stopped/); assert.equal(f.sent.length, 0);
  const pending = f.client.status(); await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(f.client.configure(), /Another companion action/); assert.equal(f.sent.length, 1);
  f.answer(); await pending;
});

test('review replies keep only bounded model output, usage and provider identity', async () => {
  const f = fixture();
  const request = { connectionId: 'personal-1', model: 'claude-sonnet-4', stage: 'interpret', request: { system: 'rules', input: 'snapshot', policyVersion: '1', maxOutputTokens: 1600 }, apiKey: 'never-send' };
  const pending = f.client.review(request); await new Promise(resolve => setImmediate(resolve));
  f.answer({ text: '{}', provider: 'hicap', model: 'claude-sonnet-4', usage: status().usage, servedModel: 'claude-sonnet-4-20250514', secret: 'never-return' });
  const reply = await pending;
  assert.equal(reply.text, '{}'); assert.equal(reply.servedModel, 'claude-sonnet-4-20250514'); assert.ok(!JSON.stringify(reply).includes('never-return')); assert.ok(!JSON.stringify(f.sent).includes('never-send'));
  const bad = fixture(); const result = bad.client.review(request); await new Promise(resolve => setImmediate(resolve));
  bad.answer({ text: 'x'.repeat(32001), provider: 'hicap', model: 'claude-sonnet-4', usage: status().usage });
  await assert.rejects(result, /unexpected reply/);
});

test('documented companion error categories give specific safe guidance without arbitrary error text', () => {
  for (const code of ['provider_auth', 'provider_limit', 'provider_request', 'provider_unavailable', 'missing_key', 'state_error', 'save_error', 'credential_error', 'replayed', 'malformed_response', 'helper_error']) {
    const error = companionError(code); assert.equal(error.code, code); assert.ok(error.message.length > 20);
  }
  assert.equal(companionError('Bearer secret injected into code').code, 'provider');
  assert.ok(!companionError('Bearer secret injected into code').message.includes('secret'));
});

test('Gemini status and review replies keep bounded nonsecret connection and served-model metadata', async () => {
  const data = status(); data.connections[0] = { id: 'gemini-personal', provider: 'gemini', label: 'My Gemini', model: 'models/gemini-fixture', apiKey: 'do-not-return' };
  const f = fixture({ reply: data }); const pending = f.client.status();
  await new Promise(resolve => setImmediate(resolve)); f.answer();
  const saved = await pending; assert.equal(saved.connections[0].provider, 'gemini');
  assert.equal(saved.connections[0].model, 'models/gemini-fixture'); assert.equal(JSON.stringify(saved).includes('do-not-return'), false);
  const request = f.client.review({ connectionId: 'gemini-personal', model: 'models/gemini-fixture', stage: 'interpret', request: { system: 'rules', input: 'fictional', policyVersion: '1', maxOutputTokens: 1600 } });
  await new Promise(resolve => setImmediate(resolve));
  f.answer({ text: '{}', provider: 'gemini', model: 'models/gemini-fixture', servedModel: 'gemini-fixture-001', usage: status().usage, apiKey: 'do-not-return' });
  const reply = await request; assert.equal(reply.servedModel, 'gemini-fixture-001'); assert.equal(reply.provider, 'gemini');
  assert.equal(JSON.stringify(reply).includes('do-not-return'), false);
});

test('malformed Gemini model resources are rejected from saved connection metadata', async () => {
  for (const model of ['models/', 'models/models/x', 'model/path', 'gemini\n', 'gemini\u2028', 'x?key=secret', 'x:y', 'x'.repeat(121)]) {
    assert.equal(geminiModelId(model), null);
    const data = status(); Object.assign(data.connections[0], { provider: 'gemini', model });
    const f = fixture({ reply: data }); const pending = f.client.status();
    await new Promise(resolve => setImmediate(resolve)); f.answer();
    await assert.rejects(pending, /unexpected reply/);
  }
  assert.equal(geminiModelId('models/gemini-fixture'), 'gemini-fixture');
  assert.equal(geminiModelId('gemini-fixture'), 'gemini-fixture');
});
