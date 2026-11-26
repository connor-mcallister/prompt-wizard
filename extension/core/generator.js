/**
 * Optional offline writing model (Qwen2.5-0.5B-Instruct, 8-bit ONNX) used only after an explicit
 * "Suggest better wording" click. It runs in this page with WebAssembly: no network, no account.
 * If its files are missing or it fails, the caller receives { ok:false } and nothing else changes.
 */
import { RUNTIME_ASSETS, LOCAL_MODEL_ASSETS, firstMissingAsset, loadTransformers, describeLoadError, resetLocalRuntime } from './runtime.js';

export const WRITER_FOLDER = 'Qwen2.5-0.5B-Instruct';
export const WRITER_ASSETS = Object.freeze([
  ...RUNTIME_ASSETS,
  ...LOCAL_MODEL_ASSETS.writing,
]);

let loading = null;

/**
 * @returns {Promise<{ok:true, generate:(messages:object[], options?:{signal?:AbortSignal, maxNewTokens?:number, onText?:(chunk:string)=>void})=>Promise<string>}
 *   |{ok:false, code:string, message:string, detail?:string}>}
 */
export function loadLocalGenerator({ fetchImpl = globalThis.fetch?.bind(globalThis), importImpl, manager } = {}) {
  if (loading) return loading;
  const attempt = (async () => {
    if (!fetchImpl) return { ok: false, code: 'UNSUPPORTED', message: 'This browser cannot load the local writing model.' };
    const missing = await firstMissingAsset(WRITER_ASSETS, fetchImpl, { manager });
    if (missing) return { ok: false, code: 'WRITER_NOT_INSTALLED', message: 'The local writing model is not installed yet. Open Set up optional features on the home page to install it (about 0.5 GB).', missing };
    try {
      const transformers = await loadTransformers({ importImpl, fetchImpl, manager });
      const { pipeline, TextStreamer, InterruptableStoppingCriteria } = transformers;
      const writer = await pipeline('text-generation', WRITER_FOLDER, { dtype: 'q8', device: 'wasm' });
      const generate = async (messages, { signal, maxNewTokens = 400, onText } = {}) => {
        if (signal?.aborted) throw Object.assign(new Error('Stopped before writing.'), { name: 'AbortError' });
        const stopper = InterruptableStoppingCriteria ? new InterruptableStoppingCriteria() : null;
        const onAbort = () => stopper?.interrupt();
        signal?.addEventListener('abort', onAbort, { once: true });
        const streamer = TextStreamer && onText
          ? new TextStreamer(writer.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: onText }) : undefined;
        try {
          const output = await writer(messages, {
            max_new_tokens: maxNewTokens, do_sample: false, repetition_penalty: 1.1,
            ...(stopper ? { stopping_criteria: stopper } : {}), ...(streamer ? { streamer } : {}),
          });
          const reply = output?.[0]?.generated_text;
          const text = Array.isArray(reply) ? reply.at(-1)?.content : reply;
          if (signal?.aborted) throw Object.assign(new Error('Stopped.'), { name: 'AbortError' });
          return String(text ?? '').trim();
        } finally { signal?.removeEventListener('abort', onAbort); }
      };
      return { ok: true, generate };
    } catch (error) {
      return { ok: false, code: 'WRITER_LOAD_FAILED', message: 'The local writing model could not start. Everything else still works.', detail: describeLoadError(error, 'writing model') };
    }
  })();
  loading = attempt;
  attempt.then(result => { if (!result.ok && loading === attempt) loading = null; }, () => { if (loading === attempt) loading = null; });
  return attempt;
}

export function resetLocalGenerator() { loading = null; }
export function resetGeneratorForTests() { resetLocalGenerator(); resetLocalRuntime(); }
