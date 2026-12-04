/** Offline inference uses packaged assets or a completed browser installation.
 * Only the setup manager downloads model files. Inference never fetches remote URLs.
 */
import { browserModels } from './browser-models.js';

export const RUNTIME_ASSETS = Object.freeze([
  'vendor/transformers.min.js',
  'vendor/ort-wasm-simd-threaded.asyncify.wasm',
  'vendor/ort-wasm-simd-threaded.asyncify.mjs',
]);

export const LOCAL_MODEL_ASSETS = Object.freeze({
  classifier: Object.freeze(['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].map(file => `models/all-MiniLM-L6-v2/${file}`)),
  writing: Object.freeze(['config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].map(file => `models/Qwen2.5-0.5B-Instruct/${file}`)),
});
export const assetUrl = path => new URL(`../${path}`, import.meta.url).href;
const modelUrls = new Set(Object.values(LOCAL_MODEL_ASSETS).flat().map(assetUrl));
const runtimeUrls = new Set(RUNTIME_ASSETS.map(assetUrl));
const urlOf = input => new URL(String(input?.url ?? input), import.meta.url).href;
const missingResponse = () => new Response(null, { status: 404, statusText: 'Not installed locally' });
const present = response => Boolean(response?.ok) && response.headers?.get?.('content-length') !== '0';
async function release(response) { try { await response?.body?.cancel(); } catch {} }

/** Strict allowlist shared by Transformers' cache and fetch hooks. */
export function createLocalModelFetch({ fetchImpl = globalThis.fetch?.bind(globalThis), manager = browserModels } = {}) {
  return async (input, init = {}) => {
    const url = urlOf(input);
    const isModel = modelUrls.has(url);
    if (!isModel && !runtimeUrls.has(url)) {
      if (/^https?:/.test(url)) throw new Error('Remote fetching is disabled during model use.');
      return missingResponse();
    }
    let local;
    if (fetchImpl) {
      try { local = await fetchImpl(url, { ...init, credentials: 'omit', cache: 'no-store' }); }
      catch (error) { if (!isModel) throw error; }
    }
    if (present(local)) return local;
    await release(local);
    if (!isModel) return missingResponse();
    let cached;
    try { cached = await manager?.matchLocalAsset(url); } catch {}
    if (!present(cached)) { await release(cached); return missingResponse(); }
    if ((init.method ?? input?.method ?? 'GET').toUpperCase() === 'HEAD') {
      const head = new Response(null, { status: cached.status, statusText: cached.statusText, headers: cached.headers });
      await release(cached); return head;
    }
    return cached;
  };
}

/** HEAD checks use the managed installation only for recognized model assets. */
export async function firstMissingAsset(assets, fetchImpl, { manager = browserModels } = {}) {
  const readLocal = createLocalModelFetch({ fetchImpl, manager });
  for (const asset of assets) {
    try {
      const response = await readLocal(assetUrl(asset), { method: 'HEAD' });
      const ok = present(response); await release(response);
      if (!ok) return asset;
    } catch { return asset; }
  }
  return null;
}

/** Presence/status only: no model import, initialization or remote request. */
export async function getLocalModelStatus(id, { fetchImpl = globalThis.fetch?.bind(globalThis), manager = browserModels } = {}) {
  const assets = LOCAL_MODEL_ASSETS[id];
  if (!assets) return { id, status: 'unavailable', source: null, reason: 'unknown_model' };
  if (!fetchImpl) return { id, status: 'unavailable', source: null, reason: 'local_fetch_unavailable' };
  const missingRuntime = await firstMissingAsset(RUNTIME_ASSETS, fetchImpl, { manager });
  if (missingRuntime) return { id, status: 'unavailable', source: null, reason: 'runtime_missing', missing: missingRuntime, message: 'The bundled model runtime is missing. Reload or reinstall the extension.' };
  let manualComplete = true;
  for (const asset of assets) {
    try {
      const response = await fetchImpl(assetUrl(asset), { method: 'HEAD', credentials: 'omit', cache: 'no-store' });
      const ok = present(response); await release(response);
      if (!ok) { manualComplete = false; break; }
    } catch { manualComplete = false; break; }
  }
  if (manualComplete) return { id, status: 'installed', source: 'bundled', verified: false };
  try {
    const stored = await manager?.getStatus(id);
    if (stored?.status === 'installed') return { ...stored, id, source: 'browser' };
    return { ...stored, id, status: stored?.status ?? 'missing', source: null };
  } catch {
    return { id, status: 'unavailable', source: null, reason: 'storage_unavailable' };
  }
}

let loaded = null;
let runtimeGeneration = 0;

/** Configure the bundled library; no model or remote code is imported here. */
export function loadTransformers({ importImpl = specifier => import(specifier), fetchImpl = globalThis.fetch?.bind(globalThis), manager = browserModels } = {}) {
  if (loaded) return loaded;
  const generation = runtimeGeneration;
  const attempt = (async () => {
    const transformers = await importImpl(assetUrl('vendor/transformers.min.js'));
    if (generation !== runtimeGeneration) throw Object.assign(new Error('The local model runtime was reset.'), { name: 'AbortError' });
    const { env } = transformers;
    const fetchLocal = createLocalModelFetch({ fetchImpl, manager });
    env.allowRemoteModels = false; env.allowLocalModels = true;
    env.localModelPath = assetUrl('models/');
    env.useBrowserCache = false; env.useFSCache = false; env.useFS = false;
    env.fetch = fetchLocal;
    env.useCustomCache = true;
    env.customCache = {
      async match(input) {
        let url; try { url = urlOf(input); } catch { return undefined; }
        if (!modelUrls.has(url)) return undefined;
        const response = await fetchLocal(url);
        if (response?.ok) return response;
        await release(response); return undefined;
      },
      async put() {}, // Only the setup manager commits verified browser installations.
    };
    env.backends.onnx.wasm.wasmPaths = { mjs: assetUrl('vendor/ort-wasm-simd-threaded.asyncify.mjs'), wasm: assetUrl('vendor/ort-wasm-simd-threaded.asyncify.wasm') };
    env.backends.onnx.wasm.numThreads = 1; env.backends.onnx.wasm.proxy = false;
    return transformers;
  })();
  loaded = attempt;
  attempt.catch(() => { if (loaded === attempt) loaded = null; });
  return attempt;
}

/** Short, local-only diagnostic text; never sent to a service. */
export function describeLoadError(error, label) {
  console.error(`[AI Librarian ${label}] load failed:`, error);
  return String(error?.message ?? error).replace(/\s+/g, ' ').slice(0, 220);
}

export function resetLocalRuntime() { runtimeGeneration++; loaded = null; }
export const resetRuntimeForTests = resetLocalRuntime;
