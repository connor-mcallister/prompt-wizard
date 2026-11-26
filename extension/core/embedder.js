/**
 * Loads the bundled, offline sentence-embedding model (a small BERT-family model) with
 * Transformers.js. Nothing is fetched from the internet: the runtime lives in vendor/ and the
 * model files in models/. If they are missing or fail to load, the caller receives { ok:false }
 * and the rules-only wizard keeps working.
 */
import { RUNTIME_ASSETS, LOCAL_MODEL_ASSETS, firstMissingAsset, loadTransformers, describeLoadError, resetLocalRuntime } from './runtime.js';

export const MODEL_FOLDER = 'all-MiniLM-L6-v2';
export const REQUIRED_ASSETS = Object.freeze([
  ...RUNTIME_ASSETS,
  ...LOCAL_MODEL_ASSETS.classifier,
]);

let loading = null;

/** @returns {Promise<{ok:true, embed:(text:string)=>Promise<Float32Array>}|{ok:false, code:string, message:string, detail?:string}>} */
export function loadLocalEmbedder({ fetchImpl = globalThis.fetch?.bind(globalThis), importImpl, manager } = {}) {
  if (loading) return loading;
  const attempt = (async () => {
    if (!fetchImpl) return { ok: false, code: 'UNSUPPORTED', message: 'This browser cannot load the local model.' };
    const missing = await firstMissingAsset(REQUIRED_ASSETS, fetchImpl, { manager });
    if (missing) return { ok: false, code: 'MODEL_NOT_INSTALLED', message: 'The local model is not installed yet. Open Set up optional features on the home page to install it.', missing };
    try {
      const { pipeline } = await loadTransformers({ importImpl, fetchImpl, manager });
      const extractor = await pipeline('feature-extraction', MODEL_FOLDER, { dtype: 'q8', device: 'wasm' });
      return { ok: true, embed: async text => (await extractor(String(text), { pooling: 'mean', normalize: true })).data };
    } catch (error) {
      // The draft is never part of this load. The short detail is shown on this computer only.
      return { ok: false, code: 'MODEL_LOAD_FAILED', message: 'The local model could not start. Rules-only review still works.', detail: describeLoadError(error, 'local model') };
    }
  })();
  loading = attempt;
  attempt.then(result => { if (!result.ok && loading === attempt) loading = null; }, () => { if (loading === attempt) loading = null; });
  return attempt;
}

/** Test hook: forget cached load results. */
export function resetLocalEmbedder() { loading = null; }
export function resetEmbedderForTests() { resetLocalEmbedder(); resetLocalRuntime(); }
