import { Sha256Stream } from './sha256-stream.js';

export const MODEL_DOWNLOAD_ORIGINS = Object.freeze(['https://huggingface.co/*', 'https://*.hf.co/*']);
export const MODEL_DOWNLOAD_PERMISSIONS = Object.freeze(['unlimitedStorage']);
const INDEX_CACHE = 'ai-librarian-model-index-v1';
const CACHE_PREFIX = 'ai-librarian-verified-model-';
const INDEX_ORIGIN = 'https://prompt-wizard.invalid/local-model-index/';
const JSON_LIMIT = 32 * 1024 * 1024;

function definition({ id, folder, repository, revision, sha256, title, description, sizeLabel, bytes, storageBytes, extra = [] }) {
  const files = ['config.json', ...extra, 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].map(name => Object.freeze({
    name, url: `https://huggingface.co/${repository}/resolve/${revision}/${name}`,
    type: name.endsWith('.json') ? 'json' : 'weights',
    maxBytes: name.endsWith('.json') ? JSON_LIMIT : id === 'classifier' ? 64 * 1024 * 1024 : 768 * 1024 * 1024,
    ...(name.endsWith('.onnx') ? { sha256 } : {}),
  }));
  return Object.freeze({ id, folder, repository, revision, title, description, sizeLabel, bytes, storageBytes, files: Object.freeze(files) });
}

export const MODEL_CATALOG = Object.freeze([
  definition({
    id: 'classifier', folder: 'all-MiniLM-L6-v2', repository: 'Xenova/all-MiniLM-L6-v2',
    revision: '751bff37182d3f1213fa05d7196b954e230abad9',
    sha256: 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
    title: 'Understand the task', description: 'Suggests which kind of help your draft asks for.',
    sizeLabel: 'About 23 MB', bytes: 23_000_000, storageBytes: 32_000_000,
  }),
  definition({
    id: 'writing', folder: 'Qwen2.5-0.5B-Instruct', repository: 'onnx-community/Qwen2.5-0.5B-Instruct',
    revision: '516c8d04add8a80c5228f32102b57953b8d421a9',
    sha256: '41834041ab1b29eff9fc592f1a29a1844133aea35832ea9fa91682be13016100',
    title: 'Suggest better wording', description: 'Writes a separate proposal for you to check.',
    sizeLabel: 'About 0.5 GB', bytes: 512_000_000, storageBytes: 600_000_000,
    extra: ['generation_config.json'],
  }),
]);

export class ModelSetupError extends Error {
  constructor(code, message) { super(message); this.name = 'ModelSetupError'; this.code = code; }
}
const abortError = () => Object.assign(new Error('Download cancelled. Basic review still works.'), { name: 'AbortError', code: 'CANCELLED' });
const checkAbort = signal => { if (signal?.aborted) throw abortError(); };
const unavailable = () => new ModelSetupError('UNAVAILABLE', 'Open the installed Chrome extension to set up these features. Basic review still works.');

export function requestModelDownloadAccess() {
  const chrome = globalThis.chrome;
  if (!chrome?.permissions?.request) return Promise.reject(unavailable());
  // Called directly from the user's Download click, before any asynchronous work.
  return new Promise((resolve, reject) => {
    chrome.permissions.request({ origins: [...MODEL_DOWNLOAD_ORIGINS], permissions: [...MODEL_DOWNLOAD_PERMISSIONS] }, granted => {
      const error = chrome.runtime?.lastError;
      if (error) reject(new ModelSetupError('PERMISSION_ERROR', 'Chrome could not allow the download. Try again from the installed extension.'));
      else resolve(Boolean(granted));
    });
  });
}

function friendlyError(error) {
  if (error?.name === 'AbortError' || error instanceof ModelSetupError) return error;
  if (error?.name === 'QuotaExceededError' || /quota|disk.*full|storage.*full/i.test(error?.message ?? '')) {
    return new ModelSetupError('STORAGE_FULL', 'Chrome could not save this download. Free some device storage and try again. Basic review still works.');
  }
  return new ModelSetupError('DOWNLOAD_FAILED', 'The download could not finish. Check your connection and try again. Basic review still works.');
}

function safeDownloadUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password
      && (url.hostname === 'huggingface.co' || url.hostname === 'hf.co' || url.hostname.endsWith('.hf.co'));
  } catch { return false; }
}

/** Browser-managed model files only. No method other than install performs network requests. */
export function createModelManager({
  cacheStorage = globalThis.caches,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  requestAccess = requestModelDownloadAccess,
  storage = globalThis.navigator?.storage,
  locks = globalThis.navigator?.locks,
  catalog = MODEL_CATALOG,
  localBaseUrl = new URL('../models/', import.meta.url).href,
  uniqueId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  now = () => new Date(),
} = {}) {
  const models = new Map(catalog.map(model => [model.id, model]));
  const assets = new Map(catalog.flatMap(model => model.files.map(file => [new URL(`${model.folder}/${file.name}`, localBaseUrl).href, { model, file }])));
  const active = new Map();
  const supported = () => Boolean(cacheStorage?.open && cacheStorage?.keys && cacheStorage?.delete);
  const getModel = id => { const model = models.get(id); if (!model) throw new ModelSetupError('UNKNOWN_MODEL', 'That optional feature was not found.'); return model; };
  const prefix = model => `${CACHE_PREFIX}${model.id}-`;
  const key = model => `${INDEX_ORIGIN}${encodeURIComponent(model.id)}`;

  async function rawMarker(model) {
    const index = await cacheStorage.open(INDEX_CACHE);
    const response = await index.match(key(model));
    if (!response) return null;
    try { return await response.json(); } catch { return null; }
  }

  async function installed(model) {
    const marker = await rawMarker(model);
    if (marker?.formatVersion !== 1 || marker.id !== model.id || marker.revision !== model.revision
      || typeof marker.cacheName !== 'string' || !marker.cacheName.startsWith(prefix(model))
      || !Array.isArray(marker.files) || marker.files.length !== model.files.length) return null;
    if (!(await cacheStorage.keys()).includes(marker.cacheName)) return null;
    const cache = await cacheStorage.open(marker.cacheName);
    for (const file of model.files) {
      const record = marker.files.find(item => item.name === file.name && item.url === file.url);
      if (!record || !Number.isSafeInteger(record.bytes) || record.bytes <= 0 || record.bytes > file.maxBytes
        || !/^[a-f0-9]{64}$/.test(record.sha256 ?? '') || (file.sha256 && record.sha256 !== file.sha256)) return null;
      const response = await cache.match(file.url);
      // Presence probes must not retain an unread stream for a large weight file.
      if (response?.body) void response.body.cancel().catch(() => {});
      if (!response?.ok || response.headers.get('x-ai-librarian-model') !== model.id
        || response.headers.get('x-ai-librarian-revision') !== model.revision) return null;
    }
    return { marker, cache };
  }

  async function getStatus(id) {
    const model = getModel(id);
    if (!supported()) return { id, status: 'unavailable', message: unavailable().message };
    try {
      const ready = await installed(model);
      return ready ? { id, status: 'installed', source: 'browser', revision: model.revision, bytes: ready.marker.files.reduce((sum, file) => sum + file.bytes, 0) }
        : { id, status: 'missing', revision: model.revision };
    } catch { return { id, status: 'error', message: 'Chrome could not read the saved model files. Try checking again. Basic review still works.' }; }
  }

  function withLock(model, action) {
    if (!locks?.request) return action(false);
    return locks.request(`ai-librarian-install-${model.id}`, { ifAvailable: true }, lock => {
      if (!lock) throw new ModelSetupError('BUSY', 'This feature is being set up in another tab. Wait for that download to finish.');
      return action(true);
    });
  }

  async function downloadFile({ model, file, cache, signal, report, received }) {
    checkAbort(signal);
    if (!safeDownloadUrl(file.url)) throw new ModelSetupError('UNSAFE_SOURCE', 'The model download address was not recognized.');
    const response = await fetchImpl(file.url, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'follow', signal });
    if (!response.ok || !response.body || response.type === 'opaque') throw new ModelSetupError('DOWNLOAD_FAILED', `A model file could not be downloaded (HTTP ${response.status}). Check your connection and try again.`);
    if (response.url && !safeDownloadUrl(response.url)) throw new ModelSetupError('UNSAFE_SOURCE', 'The model download redirected to an unrecognized address.');
    const reader = response.body.getReader(), hash = new Sha256Stream(), jsonParts = [];
    let bytes = 0, digest = null, finished = false;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          checkAbort(signal);
          const next = await reader.read();
          checkAbort(signal);
          if (next.done) {
            if (!bytes) throw new ModelSetupError('EMPTY_FILE', 'A model file was empty. Try the download again.');
            report({ status: 'verifying', receivedBytes: received() });
            digest = hash.digestHex();
            if (file.sha256 && digest !== file.sha256) throw new ModelSetupError('CHECKSUM_FAILED', 'A model file did not match its expected checksum. It was not installed. Try again.');
            if (file.type === 'json') {
              const joined = new Uint8Array(bytes); let offset = 0;
              for (const part of jsonParts) { joined.set(part, offset); offset += part.length; }
              let parsed;
              try { parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(joined)); } catch {}
              if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new ModelSetupError('INVALID_JSON', 'A model configuration file was not valid. It was not installed. Try again.');
            }
            finished = true; controller.close(); return;
          }
          const chunk = next.value;
          if (!(chunk instanceof Uint8Array)) throw new ModelSetupError('INVALID_FILE', 'The model download could not be read. Try again.');
          bytes += chunk.byteLength;
          if (bytes > file.maxBytes) throw new ModelSetupError('FILE_TOO_LARGE', 'A model file was larger than expected. It was not installed.');
          hash.update(chunk);
          if (file.type === 'json') jsonParts.push(chunk.slice());
          received(chunk.byteLength);
          report({ status: 'downloading', receivedBytes: received() });
          controller.enqueue(chunk);
        } catch (error) { controller.error(error); await reader.cancel(error).catch(() => {}); }
      },
      cancel(reason) { return reader.cancel(reason); },
    });
    try {
      await cache.put(file.url, new Response(stream, { headers: {
        'content-type': file.type === 'json' ? 'application/json' : 'application/octet-stream',
        'x-ai-librarian-model': model.id, 'x-ai-librarian-revision': model.revision,
      } }));
      if (!finished || !digest) throw new ModelSetupError('INCOMPLETE_FILE', 'A model download was interrupted. It was not installed.');
      return { name: file.name, url: file.url, bytes, sha256: digest };
    } catch (error) { await reader.cancel(error).catch(() => {}); throw error; }
  }

  async function install(id, { onProgress, signal, force = false } = {}) {
    const model = getModel(id);
    if (!supported() || !fetchImpl) throw unavailable();
    checkAbort(signal);
    if (active.has(id)) throw new ModelSetupError('BUSY', 'This feature is already downloading.');
    // Do not move this request behind an await: Chrome requires the click gesture.
    let permission;
    try { permission = requestAccess(); } catch (error) { throw friendlyError(error); }
    const operation = (async () => {
      if (!await permission) throw new ModelSetupError('PERMISSION_DENIED', 'Download permission was not allowed. Basic review still works; you can try again when ready.');
      checkAbort(signal);
      return withLock(model, async exclusive => {
        if (!force && await installed(model)) return getStatus(id);
        checkAbort(signal);
        const previous = await rawMarker(model);
        if (exclusive) {
          // Recover space from an interrupted tab before checking the quota.
          // The lock ensures none of these are another active download; retain
          // the earlier ready marker's cache until its replacement succeeds.
          for (const name of await cacheStorage.keys()) if (name.startsWith(prefix(model)) && name !== previous?.cacheName) await cacheStorage.delete(name);
        }
        try {
          const estimate = await storage?.estimate?.();
          if (estimate?.quota > 0 && Number.isFinite(estimate.usage) && estimate.quota - estimate.usage < (model.storageBytes ?? model.bytes)) {
            throw new ModelSetupError('STORAGE_FULL', 'There is not enough browser storage for this download. Free some device storage and try again.');
          }
        } catch (error) { if (error instanceof ModelSetupError) throw error; }
        const cacheName = `${prefix(model)}${model.revision}-${uniqueId()}`;
        const cache = await cacheStorage.open(cacheName);
        let receivedBytes = 0, currentFile = '', lastReport = 0;
        const report = (event, always = false) => {
          const time = Date.now();
          if (!always && event.status === 'downloading' && time - lastReport < 100) return;
          lastReport = time;
          try { onProgress?.({ id, file: currentFile, ...event }); } catch {}
        };
        const controller = new AbortController();
        const cancel = () => controller.abort();
        signal?.addEventListener('abort', cancel, { once: true });
        if (signal?.aborted) controller.abort();
        let committed = false, markerWritten = false, index = null;
        try {
          const files = [];
          for (const file of model.files) {
            currentFile = file.name;
            report({ status: 'downloading', receivedBytes }, true);
            files.push(await downloadFile({ model, file, cache, signal: controller.signal, report, received: amount => (receivedBytes += amount ?? 0) }));
          }
          checkAbort(controller.signal);
          const marker = { formatVersion: 1, id, revision: model.revision, cacheName, installedAt: now().toISOString(), files };
          index = await cacheStorage.open(INDEX_CACHE);
          checkAbort(controller.signal);
          await index.put(key(model), new Response(JSON.stringify(marker), { headers: { 'content-type': 'application/json' } }));
          markerWritten = true;
          checkAbort(controller.signal);
          committed = true;
          if (previous?.cacheName?.startsWith(prefix(model)) && previous.cacheName !== cacheName) await cacheStorage.delete(previous.cacheName).catch(() => {});
          report({ status: 'installed', receivedBytes, totalBytes: receivedBytes }, true);
          return { id, status: 'installed', source: 'browser', revision: model.revision, bytes: receivedBytes };
        } catch (error) {
          controller.abort();
          if (markerWritten && !committed) {
            try {
              // A Cancel arriving during the final asynchronous write restores
              // the earlier ready marker rather than exposing the new cache.
              const current = await rawMarker(model);
              if (current?.cacheName === cacheName) {
                if (previous?.cacheName?.startsWith(prefix(model))) {
                  await index.put(key(model), new Response(JSON.stringify(previous), { headers: { 'content-type': 'application/json' } }));
                } else await index.delete(key(model));
              }
            } catch {
              // Keep the complete cache if Chrome cannot roll back its marker.
              // This avoids replacing a usable installation with missing files.
              committed = true;
              throw new ModelSetupError('CANCEL_TOO_LATE', 'The download finished before Chrome could cancel it. Choose Remove download to delete the saved files.');
            }
          }
          if (!committed) await cacheStorage.delete(cacheName).catch(() => {});
          throw friendlyError(error);
        } finally { signal?.removeEventListener('abort', cancel); }
      });
    })();
    active.set(id, operation);
    try { return await operation; }
    catch (error) { throw friendlyError(error); }
    finally { if (active.get(id) === operation) active.delete(id); }
  }

  async function remove(id) {
    const model = getModel(id);
    if (!supported()) throw unavailable();
    if (active.has(id)) throw new ModelSetupError('BUSY', 'Cancel this download before removing its files.');
    return withLock(model, async () => {
      const index = await cacheStorage.open(INDEX_CACHE);
      await index.delete(key(model));
      for (const name of await cacheStorage.keys()) if (name.startsWith(prefix(model))) await cacheStorage.delete(name);
      return { id, status: 'missing', revision: model.revision };
    });
  }

  async function matchLocalAsset(value) {
    const url = typeof value === 'string' ? value : value?.url;
    const entry = assets.get(url);
    if (!entry || !supported()) return null;
    try {
      const ready = await installed(entry.model);
      return ready ? await ready.cache.match(entry.file.url) ?? null : null;
    } catch { return null; }
  }

  return { getStatus, install, remove, matchLocalAsset };
}

export const browserModels = createModelManager();
