import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RUNTIME_ASSETS, LOCAL_MODEL_ASSETS, assetUrl, createLocalModelFetch,
  firstMissingAsset, getLocalModelStatus, loadTransformers, resetLocalRuntime,
} from '../extension/core/runtime.js';
import { loadLocalEmbedder, resetLocalEmbedder, resetEmbedderForTests } from '../extension/core/embedder.js';
import { loadLocalGenerator, resetLocalGenerator, resetGeneratorForTests } from '../extension/core/generator.js';

const modelFiles = Object.values(LOCAL_MODEL_ASSETS).flat();
const isModel = url => modelFiles.some(file => assetUrl(file) === String(url));
const missing = () => new Response(null, { status: 404 });
const response = body => new Response(body, { headers: { 'content-type': 'application/json', 'content-length': String(new TextEncoder().encode(body).length) } });
const envFixture = () => ({ backends: { onnx: { wasm: {} } } });
function bundledRuntimeOnly(calls = []) {
  return async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET' });
    return RUNTIME_ASSETS.some(file => assetUrl(file) === url) ? response('runtime') : missing();
  };
}
function managedFiles(installed = true) {
  return {
    installed,
    async matchLocalAsset(url) { return this.installed && isModel(url) ? response('cached model fixture') : null; },
    async getStatus(id) { return { id, status: this.installed ? 'installed' : 'missing', source: this.installed ? 'browser' : null }; },
  };
}

test('packaged model files take precedence over a managed installation', async () => {
  let cacheCalls = 0;
  const manager = { async matchLocalAsset() { cacheCalls++; return response('cache'); } };
  const read = createLocalModelFetch({ fetchImpl: async () => response('manual'), manager });
  assert.equal(await (await read(assetUrl(LOCAL_MODEL_ASSETS.classifier[0]))).text(), 'manual');
  assert.equal(cacheCalls, 0);
});

test('managed installation supplies both HEAD and GET locally and rejects remote inference requests', async () => {
  const calls = [], manager = managedFiles();
  const read = createLocalModelFetch({ fetchImpl: bundledRuntimeOnly(calls), manager });
  const url = assetUrl(LOCAL_MODEL_ASSETS.classifier[0]);
  const head = await read(url, { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(head.body, null);
  assert.equal(await (await read(url)).text(), 'cached model fixture');
  await assert.rejects(read('https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/config.json'), /Remote fetching is disabled/);
  await assert.rejects(read('https://unrelated.example/model.onnx'), /Remote fetching is disabled/);
  assert.ok(calls.every(call => !/^https?:/.test(call.url)));
  assert.equal((await read(assetUrl('models/unknown/model.onnx'))).status, 404);
});

test('model presence can fall back to a completed installation but vendor runtime cannot', async () => {
  const manager = managedFiles();
  assert.equal(await firstMissingAsset([...RUNTIME_ASSETS, ...LOCAL_MODEL_ASSETS.classifier], bundledRuntimeOnly(), { manager }), null);
  assert.equal(await firstMissingAsset(RUNTIME_ASSETS, async () => missing(), { manager }), RUNTIME_ASSETS[0]);
  manager.installed = false;
  assert.equal(await firstMissingAsset(LOCAL_MODEL_ASSETS.classifier, bundledRuntimeOnly(), { manager }), LOCAL_MODEL_ASSETS.classifier[0]);
});

test('an empty manually installed file is not reported as ready', async () => {
  const manager = managedFiles(false);
  const fetchImpl = async url => url === assetUrl(LOCAL_MODEL_ASSETS.classifier[0])
    ? new Response(null, { headers: { 'content-length': '0' } }) : response('present');
  const status = await getLocalModelStatus('classifier', { fetchImpl, manager });
  assert.equal(status.status, 'missing');
  assert.equal(await firstMissingAsset(LOCAL_MODEL_ASSETS.classifier, fetchImpl, { manager }), LOCAL_MODEL_ASSETS.classifier[0]);
});

test('setup status uses HEAD checks and differentiates folder files from managed storage', async () => {
  let storeReads = 0;
  const manager = {
    async matchLocalAsset() { throw new Error('status must not read model bodies'); },
    async getStatus(id) { storeReads++; return { id, status: 'installed', source: 'browser' }; },
  };
  const manual = await getLocalModelStatus('classifier', { fetchImpl: async (url, init) => { assert.equal(init.method, 'HEAD'); return response('manual'); }, manager });
  assert.equal(manual.status, 'installed'); assert.equal(manual.source, 'bundled'); assert.equal(manual.verified, false);
  assert.equal(storeReads, 0);
  const cached = await getLocalModelStatus('writing', { fetchImpl: bundledRuntimeOnly(), manager });
  assert.equal(cached.status, 'installed'); assert.equal(cached.source, 'browser'); assert.equal(storeReads, 1);
  const brokenRuntime = await getLocalModelStatus('classifier', { fetchImpl: async () => missing(), manager });
  assert.equal(brokenRuntime.status, 'unavailable'); assert.equal(brokenRuntime.reason, 'runtime_missing'); assert.equal(storeReads, 1);
  const noFiles = await getLocalModelStatus('classifier', { fetchImpl: bundledRuntimeOnly(), manager: managedFiles(false) });
  assert.equal(noFiles.status, 'missing'); assert.equal(noFiles.source, null);
});

test('offline runtime hooks use managed files for metadata and actual model reads, never remote keys', async () => {
  resetEmbedderForTests();
  const env = envFixture(), calls = [], manager = managedFiles();
  const result = await loadLocalEmbedder({
    fetchImpl: bundledRuntimeOnly(calls), manager,
    importImpl: async () => ({ env, pipeline: async () => {
      const meta = await env.customCache.match(assetUrl('models/all-MiniLM-L6-v2/tokenizer_config.json'));
      assert.equal(meta.headers.get('content-length'), String('cached model fixture'.length));
      await meta.body.cancel();
      assert.equal(await (await env.fetch(assetUrl('models/all-MiniLM-L6-v2/onnx/model_quantized.onnx'))).text(), 'cached model fixture');
      assert.equal(await env.customCache.match('https://huggingface.co/all-MiniLM-L6-v2/resolve/main/config.json'), undefined);
      await assert.rejects(env.fetch('https://huggingface.co/model'), /Remote fetching is disabled/);
      return async () => ({ data: new Float32Array([1, 2]) });
    } }),
  });
  assert.equal(result.ok, true);
  assert.deepEqual(Array.from(await result.embed('fictional request')), [1, 2]);
  assert.equal(env.allowRemoteModels, false); assert.equal(env.allowLocalModels, true);
  assert.equal(env.useFS, false); assert.equal(env.useFSCache, false); assert.equal(env.useBrowserCache, false);
  assert.equal(env.useCustomCache, true);
  assert.ok(calls.every(call => !/^https?:/.test(call.url)));
  resetEmbedderForTests();
});

test('the bundled library loads tokenizer metadata and JSON from managed storage without inference or network', async () => {
  resetLocalRuntime();
  const seen = [], nativeCalls = [];
  const data = {
    'tokenizer_config.json': { tokenizer_class: 'PreTrainedTokenizer', model_max_length: 512, unk_token: '[UNK]' },
    'tokenizer.json': { version: '1.0', model: { type: 'WordLevel', vocab: { '[UNK]': 0, hello: 1 }, unk_token: '[UNK]' }, pre_tokenizer: { type: 'Whitespace' }, normalizer: null, post_processor: null, decoder: null, added_tokens: [] },
  };
  const manager = { async matchLocalAsset(url) {
    seen.push(url);
    const file = Object.keys(data).find(name => url === assetUrl(`models/all-MiniLM-L6-v2/${name}`));
    return file ? response(JSON.stringify(data[file])) : null;
  } };
  const library = await loadTransformers({
    manager, fetchImpl: bundledRuntimeOnly(nativeCalls),
    importImpl: async () => {
      const actual = await import('../extension/vendor/transformers.min.js');
      // Node does not expose this browser WASM backend. Tokenizer parsing needs no backend.
      actual.env.backends.onnx.wasm ??= {};
      return actual;
    },
  });
  const tokenizer = await library.AutoTokenizer.from_pretrained('all-MiniLM-L6-v2', { local_files_only: true });
  assert.deepEqual(tokenizer.encode('hello'), [1]);
  assert.ok(seen.filter(url => url.endsWith('/tokenizer_config.json')).length >= 2, 'actual metadata and file loading both use the adapter');
  assert.ok(seen.some(url => url.endsWith('/tokenizer.json')));
  assert.ok(nativeCalls.every(call => !/^https?:/.test(call.url)));
  resetLocalRuntime();
});

test('missing-model failures retry after installation in the same page, and resets do not retain removed files', async () => {
  resetEmbedderForTests();
  const manager = managedFiles(false), env = envFixture(); let imports = 0;
  const options = { manager, fetchImpl: bundledRuntimeOnly(), importImpl: async () => { imports++; return { env, pipeline: async () => async () => ({ data: new Float32Array([1]) }) }; } };
  assert.equal((await loadLocalEmbedder(options)).code, 'MODEL_NOT_INSTALLED');
  manager.installed = true;
  assert.equal((await loadLocalEmbedder(options)).ok, true); assert.equal(imports, 1);
  resetLocalEmbedder(); manager.installed = false;
  assert.equal((await loadLocalEmbedder(options)).code, 'MODEL_NOT_INSTALLED');
  assert.equal(imports, 1);
  resetEmbedderForTests();
});

test('writing failures retry after installation and resetting does not dispose an in-use generator', async () => {
  resetGeneratorForTests();
  const manager = managedFiles(false), env = envFixture(); let disposed = false;
  const writer = async () => [{ generated_text: [{ content: 'fictional output' }] }]; writer.dispose = () => { disposed = true; };
  const options = { manager, fetchImpl: bundledRuntimeOnly(), importImpl: async () => ({ env, pipeline: async () => writer }) };
  assert.equal((await loadLocalGenerator(options)).code, 'WRITER_NOT_INSTALLED');
  manager.installed = true;
  const loaded = await loadLocalGenerator(options); assert.equal(loaded.ok, true);
  resetLocalGenerator(); assert.equal(disposed, false);
  assert.equal(await loaded.generate([]), 'fictional output');
  manager.installed = false;
  assert.equal((await loadLocalGenerator(options)).code, 'WRITER_NOT_INSTALLED');
  resetGeneratorForTests();
});

test('an obsolete import failure cannot clear a newer successful loader', async () => {
  resetEmbedderForTests();
  let finishOld;
  const old = loadLocalEmbedder({ fetchImpl: async () => response('manual'), importImpl: () => new Promise(resolve => { finishOld = resolve; }) });
  while (!finishOld) await new Promise(resolve => setImmediate(resolve));
  resetEmbedderForTests();
  let imports = 0;
  const options = { fetchImpl: async () => response('manual'), importImpl: async () => { imports++; return { env: envFixture(), pipeline: async () => async () => ({ data: new Float32Array([3]) }) }; } };
  const fresh = await loadLocalEmbedder(options); assert.equal(fresh.ok, true);
  finishOld({ env: envFixture() });
  assert.equal((await old).ok, false);
  assert.equal(await loadLocalEmbedder(options), fresh); assert.equal(imports, 1);
  resetEmbedderForTests();
});
