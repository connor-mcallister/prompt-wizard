/**
 * Loads the bundled, offline sentence-embedding model (a small BERT-family model) with
 * Transformers.js. Nothing is fetched from the internet: the runtime lives in vendor/ and the
 * model files in models/. If they are missing or fail to load, the caller receives { ok:false }
 * and the rules-only wizard keeps working.
 */
import { RUNTIME_ASSETS, firstMissingAsset, loadTransformers, describeLoadError, resetRuntimeForTests } from './runtime.js';

export const MODEL_FOLDER = 'all-MiniLM-L6-v2';
export const REQUIRED_ASSETS = Object.freeze([
  ...RUNTIME_ASSETS,
  `models/${MODEL_FOLDER}/config.json`,
  `models/${MODEL_FOLDER}/tokenizer.json`,
  `models/${MODEL_FOLDER}/tokenizer_config.json`,
  `models/${MODEL_FOLDER}/onnx/model_quantized.onnx`,
]);

let loading = null;

/** @returns {Promise<{ok:true, embed:(text:string)=>Promise<Float32Array>}|{ok:false, code:string, message:string, detail?:string}>} */
export function loadLocalEmbedder({ fetchImpl = globalThis.fetch?.bind(globalThis), importImpl } = {}) {
  loading ??= (async () => {
    if (!fetchImpl) return { ok: false, code: 'UNSUPPORTED', message: 'This browser cannot load the local model.' };
    const missing = await firstMissingAsset(REQUIRED_ASSETS, fetchImpl);
    if (missing) return { ok: false, code: 'MODEL_NOT_INSTALLED', message: 'The local model files are not installed. Run the model installer for your system in the project folder, then reload the extension.', missing };
    try {
      const { pipeline } = await loadTransformers({ importImpl });
      const extractor = await pipeline('feature-extraction', MODEL_FOLDER, { dtype: 'q8', device: 'wasm' });
      return { ok: true, embed: async text => (await extractor(String(text), { pooling: 'mean', normalize: true })).data };
    } catch (error) {
      // The draft is never part of this load. The short detail is shown on this computer only.
      return { ok: false, code: 'MODEL_LOAD_FAILED', message: 'The local model could not start. Rules-only review still works.', detail: describeLoadError(error, 'local model') };
    }
  })();
  return loading;
}

/** Test hook: forget cached load results. */
export function resetEmbedderForTests() { loading = null; resetRuntimeForTests(); }
