/**
 * Shared offline Transformers.js setup used by the task classifier and the optional writing model.
 * The runtime and WebAssembly files are bundled in vendor/; model files live in models/. Nothing is
 * fetched from the internet. Any missing file is reported so the rules-only wizard keeps working.
 */
export const RUNTIME_ASSETS = Object.freeze([
  'vendor/transformers.min.js',
  'vendor/ort-wasm-simd-threaded.asyncify.wasm',
  'vendor/ort-wasm-simd-threaded.asyncify.mjs',
]);

export const assetUrl = path => new URL(`../${path}`, import.meta.url).href;

/** @returns the first asset that cannot be read from the extension, or null if all are present. */
export async function firstMissingAsset(assets, fetchImpl) {
  for (const asset of assets) {
    try { const response = await fetchImpl(assetUrl(asset), { method: 'HEAD' }); if (!response.ok) return asset; }
    catch { return asset; }
  }
  return null;
}

let loaded = null;

/** Imports the bundled library once and points it at local files only. */
export function loadTransformers({ importImpl = specifier => import(specifier) } = {}) {
  loaded ??= (async () => {
    const transformers = await importImpl(assetUrl('vendor/transformers.min.js'));
    const { env } = transformers;
    env.allowRemoteModels = false; env.allowLocalModels = true;
    env.localModelPath = assetUrl('models/'); env.useBrowserCache = false;
    env.backends.onnx.wasm.wasmPaths = { mjs: assetUrl('vendor/ort-wasm-simd-threaded.asyncify.mjs'), wasm: assetUrl('vendor/ort-wasm-simd-threaded.asyncify.wasm') };
    // Extension pages are not cross-origin isolated, so multithreaded WASM is unavailable.
    env.backends.onnx.wasm.numThreads = 1; env.backends.onnx.wasm.proxy = false;
    return transformers;
  })().catch(error => { loaded = null; throw error; });
  return loaded;
}

/** Short, local-only diagnostic text; raw errors also go to this page's own console. */
export function describeLoadError(error, label) {
  console.error(`[AI Librarian ${label}] load failed:`, error);
  return String(error?.message ?? error).replace(/\s+/g, ' ').slice(0, 220);
}

export function resetRuntimeForTests() { loaded = null; }
