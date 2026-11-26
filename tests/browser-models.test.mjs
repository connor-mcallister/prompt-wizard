import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createModelManager, MODEL_CATALOG, requestModelDownloadAccess } from '../extension/core/browser-models.js';

const encoder = new TextEncoder();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const base = 'chrome-extension://fixture/models/';

class MemoryCacheStorage {
  constructor() { this.caches = new Map(); this.failPut = null; this.afterPut = null; }
  async keys() { return [...this.caches.keys()]; }
  async delete(name) { return this.caches.delete(name); }
  async open(name) {
    if (!this.caches.has(name)) {
      const entries = new Map();
      this.caches.set(name, {
        entries,
        match: async key => {
          const value = entries.get(String(key));
          return value ? new Response(value.bytes.slice(), { headers: value.headers, status: value.status }) : undefined;
        },
        delete: async key => entries.delete(String(key)),
        put: async (key, response) => {
          assert.match(String(key), /^https?:\/\//, 'CacheStorage entries must not use extension-scheme keys');
          const bytes = new Uint8Array(await response.arrayBuffer());
          await this.failPut?.({ name, key: String(key), bytes });
          entries.set(String(key), { bytes, headers: [...response.headers], status: response.status });
          await this.afterPut?.({ name, key: String(key), bytes });
        },
      });
    }
    return this.caches.get(name);
  }
}

function fixture({ fetchHook, requestAccess = () => true, locks, storage, cache = new MemoryCacheStorage(), revision = 'fixture-v1' } = {}) {
  const bodies = new Map(), calls = [], permissions = [];
  const catalog = MODEL_CATALOG.map(model => ({ ...model, revision, bytes: 100, storageBytes: 256, files: model.files.map(file => {
    const bytes = file.type === 'json' ? encoder.encode('{"vocab":{"A":1,"a":2},"fixture":true}') : Uint8Array.from({ length: 211 }, (_, i) => (i * 41) & 255);
    const asset = { ...file, maxBytes: 1024, url: `https://huggingface.co/fixture/${model.id}/resolve/${revision}/${file.name}`, ...(file.sha256 ? { sha256: sha(bytes) } : {}) };
    bodies.set(asset.url, bytes);
    return asset;
  }) }));
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const supplied = await fetchHook?.(url, options, bodies.get(url));
    if (supplied) return supplied;
    const bytes = bodies.get(url);
    if (!bytes) throw new Error('Unexpected network address');
    let offset = 0;
    return new Response(new ReadableStream({ pull(controller) {
      if (options.signal.aborted) { controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' })); return; }
      if (offset === bytes.length) { controller.close(); return; }
      const next = bytes.slice(offset, offset + 17); offset += next.length; controller.enqueue(next);
    } }));
  };
  const manager = createModelManager({ catalog, cacheStorage: cache, fetchImpl, requestAccess: () => { permissions.push('requested'); return requestAccess(); }, storage, locks, localBaseUrl: base });
  const model = id => catalog.find(item => item.id === id);
  const localUrl = (id, file = 'config.json') => `${base}${model(id).folder}/${file}`;
  return { manager, model, localUrl, calls, bodies, cache, permissions };
}

async function until(check) {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 0)); }
  assert.fail('The fixture did not reach the expected step');
}

test('checking status, matching and removing never fetch or request permissions', async () => {
  const f = fixture();
  assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
  assert.equal(await f.manager.matchLocalAsset(f.localUrl('classifier')), null);
  await f.manager.remove('classifier');
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.permissions, []);
});

test('permission is requested immediately from install, and denial does not fetch or create storage', async () => {
  let settle;
  const f = fixture({ requestAccess: () => new Promise(resolve => { settle = resolve; }) });
  const pending = f.manager.install('classifier');
  assert.deepEqual(f.permissions, ['requested']);
  assert.equal(f.cache.caches.size, 0);
  settle(false);
  await assert.rejects(pending, error => error.code === 'PERMISSION_DENIED');
  assert.deepEqual(f.calls, []);
  assert.equal(f.cache.caches.size, 0);
});

test('installation streams and verifies files, then makes complete cached assets available offline', async () => {
  const f = fixture();
  const progress = [];
  const result = await f.manager.install('classifier', { onProgress: value => progress.push(value) });
  assert.equal(result.status, 'installed'); assert.equal(result.source, 'browser');
  assert.equal(f.calls.length, 4);
  for (const { options } of f.calls) {
    assert.equal(options.method, 'GET'); assert.equal(options.credentials, 'omit'); assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal('body' in options, false, 'No prompt or request content is uploaded');
  }
  assert.ok(progress.some(value => value.status === 'verifying'));
  assert.equal(progress.at(-1).status, 'installed');
  const before = f.calls.length;
  assert.equal((await f.manager.getStatus('classifier')).status, 'installed');
  const response = await f.manager.matchLocalAsset(f.localUrl('classifier', 'onnx/model_quantized.onnx'));
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), f.bodies.get(f.model('classifier').files.at(-1).url));
  assert.equal(f.calls.length, before, 'Offline reads do not fetch');
  await f.manager.install('classifier');
  assert.equal(f.calls.length, before, 'A complete installation is not downloaded again');
});

test('partial downloads are never exposed as installed', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const f = fixture({ fetchHook: async () => { await gate; } });
  const pending = f.manager.install('classifier');
  await until(() => f.calls.length > 0);
  assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
  assert.equal(await f.manager.matchLocalAsset(f.localUrl('classifier')), null);
  release(); await pending;
  assert.equal((await f.manager.getStatus('classifier')).status, 'installed');
});

test('checksum mismatch and invalid JSON remove staged data and remain retryable', async () => {
  for (const kind of ['weights', 'json']) {
    let bad = true;
    const f = fixture({ fetchHook: async url => {
      if (bad && (kind === 'weights' ? url.endsWith('.onnx') : url.endsWith('config.json'))) return new Response(kind === 'weights' ? 'wrong weights' : '<html>error</html>');
    } });
    await assert.rejects(f.manager.install('classifier'), error => error.code === (kind === 'weights' ? 'CHECKSUM_FAILED' : 'INVALID_JSON'));
    assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
    assert.equal((await f.cache.keys()).filter(name => name.includes('verified-model')).length, 0);
    bad = false;
    assert.equal((await f.manager.install('classifier')).status, 'installed');
  }
});

test('cancellation cannot publish a partial installation', async () => {
  const controller = new AbortController();
  const f = fixture({ fetchHook: async url => {
    if (url.endsWith('.onnx')) controller.abort();
  } });
  await assert.rejects(f.manager.install('classifier', { signal: controller.signal }), error => error.name === 'AbortError');
  assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
  assert.equal(await f.manager.matchLocalAsset(f.localUrl('classifier')), null);
  assert.equal((await f.cache.keys()).filter(name => name.includes('verified-model')).length, 0);
});

test('quota errors and failed replacement preserve the prior valid installation', async () => {
  const f = fixture();
  await f.manager.install('classifier');
  const oldNames = await f.cache.keys();
  f.cache.failPut = ({ name }) => { if (name.includes('verified-model') && !oldNames.includes(name)) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); };
  await assert.rejects(f.manager.install('classifier', { force: true }), error => error.code === 'STORAGE_FULL');
  assert.deepEqual(await f.cache.keys(), oldNames);
  assert.equal((await f.manager.getStatus('classifier')).status, 'installed');
  assert.ok(await f.manager.matchLocalAsset(f.localUrl('classifier')));
});

test('cancelling during the final marker write rolls back and preserves an earlier installation', async () => {
  for (const existing of [false, true]) {
    const f = fixture();
    if (existing) await f.manager.install('classifier');
    const before = (await f.cache.keys()).filter(name => name.includes('verified-model'));
    const controller = new AbortController();
    let entered, release, paused = false;
    const writing = new Promise(resolve => { entered = resolve; });
    const block = new Promise(resolve => { release = resolve; });
    f.cache.afterPut = async ({ name }) => {
      if (name.includes('model-index') && !paused) { paused = true; entered(); await block; }
    };
    const pending = f.manager.install('classifier', { signal: controller.signal, force: true });
    await writing;
    controller.abort(); release();
    await assert.rejects(pending, error => error.name === 'AbortError');
    assert.equal((await f.manager.getStatus('classifier')).status, existing ? 'installed' : 'missing');
    assert.deepEqual((await f.cache.keys()).filter(name => name.includes('verified-model')), before);
    assert.equal(Boolean(await f.manager.matchLocalAsset(f.localUrl('classifier'))), existing);
  }
});

test('missing cache entries invalidate the complete marker; unknown and remote URLs never match', async () => {
  const f = fixture();
  await f.manager.install('classifier');
  for (const url of ['https://huggingface.co/all-MiniLM-L6-v2/resolve/main/config.json', f.localUrl('classifier') + '?x=1', f.localUrl('classifier').replace('fixture', 'other'), `${base}${f.model('classifier').folder}/missing.json`]) assert.equal(await f.manager.matchLocalAsset(url), null);
  const cache = [...f.cache.caches.entries()].find(([name]) => name.includes('verified-model'))[1];
  await cache.delete(f.model('classifier').files[0].url);
  assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
  assert.equal(await f.manager.matchLocalAsset(f.localUrl('classifier', 'onnx/model_quantized.onnx')), null);
});

test('removing one downloaded model preserves the other and makes its own files unavailable', async () => {
  const f = fixture();
  await f.manager.install('classifier'); await f.manager.install('writing');
  await f.manager.remove('classifier');
  assert.equal((await f.manager.getStatus('classifier')).status, 'missing');
  assert.equal((await f.manager.getStatus('writing')).status, 'installed');
  assert.equal(await f.manager.matchLocalAsset(f.localUrl('classifier')), null);
  assert.ok(await f.manager.matchLocalAsset(f.localUrl('writing')));
});

test('storage preflight and cross-tab locks fail clearly before fetching', async () => {
  const full = fixture({ storage: { estimate: async () => ({ quota: 300, usage: 100 }) } });
  await assert.rejects(full.manager.install('classifier'), error => error.code === 'STORAGE_FULL');
  assert.deepEqual(full.calls, []);
  const busy = fixture({ locks: { request: async (_name, _options, task) => task(null) } });
  await assert.rejects(busy.manager.install('classifier'), error => error.code === 'BUSY');
  assert.deepEqual(busy.calls, []);
  const missing = createModelManager({ cacheStorage: null });
  assert.equal((await missing.getStatus('classifier')).status, 'unavailable');
});

test('retry reclaims interrupted staging caches before quota preflight while preserving the prior ready cache', async () => {
  for (const existing of [false, true]) {
    const cache = new MemoryCacheStorage();
    const orphan = 'ai-librarian-verified-model-classifier-fixture-v1-interrupted';
    const estimates = [];
    const f = fixture({
      cache,
      locks: { request: async (_name, _options, task) => task({ name: 'fixture lock' }) },
      storage: { estimate: async () => {
        const names = await cache.keys(); estimates.push(names);
        return { quota: 1000, usage: names.includes(orphan) ? 950 : 100 };
      } },
    });
    if (existing) await f.manager.install('classifier');
    const previous = (await cache.keys()).find(name => name.includes('verified-model'));
    await cache.open(orphan);
    estimates.length = 0;
    const result = await f.manager.install('classifier', { force: true });
    assert.equal(result.status, 'installed');
    assert.equal(estimates.length, 1);
    assert.equal(estimates[0].includes(orphan), false, 'Orphan space is recovered before estimating');
    if (existing) assert.ok(estimates[0].includes(previous), 'The earlier ready cache survives until replacement');
    assert.equal((await cache.keys()).includes(orphan), false);
    assert.equal((await f.manager.getStatus('classifier')).status, 'installed');
  }
});

test('the default Chrome permission request uses one callback request and keeps permissions optional', async () => {
  const previous = globalThis.chrome;
  try {
    let request;
    globalThis.chrome = { runtime: {}, permissions: { request: (value, callback) => { request = value; callback(true); } } };
    const promise = requestModelDownloadAccess();
    assert.deepEqual(request, { origins: ['https://huggingface.co/*', 'https://*.hf.co/*'], permissions: ['unlimitedStorage'] });
    assert.equal(await promise, true);
  } finally { globalThis.chrome = previous; }
});
