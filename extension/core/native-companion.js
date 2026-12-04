/** Native Messaging transport. Credentials exist only inside the installed companion. */
export const COMPANION_HOST = 'org.promptwizard.companion';
export const COMPANION_VERSION = 1;
export const API_MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
export const API_PROVIDER_IDS = Object.freeze(['openai', 'gemini', 'hicap']);

/** Gemini uses one model resource segment, never a caller-provided URL/path. */
export function geminiModelId(value) {
  if (typeof value !== 'string' || value.length > 120) return null;
  const model = value.startsWith('models/') ? value.slice(7) : value;
  const match = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.exec(model);
  return match?.[0] === model ? model : null;
}

export function isApiProviderModel(provider, model) {
  return API_PROVIDER_IDS.includes(provider) && typeof model === 'string' && API_MODEL_PATTERN.test(model)
    && (provider !== 'gemini' || geminiModelId(model) !== null);
}

const MESSAGES = Object.freeze({
  unavailable: 'The API companion is not available. Install it for this extension, then check the connection again.',
  permission: 'Allow the optional companion connection to use API help. Basic review still works.',
  busy: 'Another companion action is still running. Wait for it to finish or stop it first.',
  timeout: 'The connection took too long. Your draft is unchanged. A submitted request may still count toward usage.',
  cancelled: 'Stopped. Your draft is unchanged. A submitted request may still count toward usage.',
  invalid_request: 'The companion could not accept this request. Preview the current inputs and try again.',
  invalid_response: 'The companion returned an unexpected reply. Your draft is unchanged.',
  missing_connection: 'This connection is no longer available. Choose or add a connection again.',
  no_connection: 'Add a personal API connection first.',
  quota: 'Your daily request allowance has been reached. Basic review is still available.',
  limit: 'Your daily request allowance has been reached. Basic review is still available.',
  usage_limit: 'Your daily request allowance has been reached. Basic review is still available.',
  provider: 'The AI service could not complete this request. Check its account, model access and usage allowance before trying again.',
  authentication: 'The service did not accept this connection. Update its key in the companion.',
  rate_limit: 'The AI service is currently limiting requests. Wait before trying again.',
  configuration: 'The saved connection could not be read. Open the companion to check it.',
  provider_auth: 'The service rejected this key or its permissions. Update the connection in the companion.',
  provider_limit: 'The service reported a usage or rate limit. Check its account dashboard before trying again.',
  provider_request: 'The service did not accept this model or request. Check the exact model ID and supported API.',
  provider_unavailable: 'The service could not finish. Your draft is unchanged. Check the connection before sending again.',
  missing_key: 'The saved key is unavailable. Open the companion to reconnect this service.',
  state_error: 'The companion could not read its settings safely. No request was sent. Check the companion setup.',
  save_error: 'The companion could not save its settings safely. No request was sent.',
  credential_error: 'Your computer could not save or remove the key. Check the connection in the companion.',
  replayed: 'This request was already submitted. Make a new preview before sending again.',
  malformed_response: 'The service returned an incomplete or unsupported response. Your draft is unchanged; nothing was applied.',
  helper_error: 'The companion could not finish this action. Your draft is unchanged.',
});

export function companionError(code = 'unavailable') {
  const safeCode = typeof code === 'string' && Object.hasOwn(MESSAGES, code) ? code : 'provider';
  const error = new Error(MESSAGES[safeCode]);
  error.code = safeCode;
  return error;
}

function safeStatus(data) {
  if (!data || !Array.isArray(data.connections) || data.connections.length > 8) throw companionError('invalid_response');
  const connections = data.connections.map(item => {
    if (!item || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id ?? '') || !isApiProviderModel(item.provider, item.model)
      || typeof item.label !== 'string' || !item.label.trim() || item.label.length > 60) throw companionError('invalid_response');
    return { id: item.id, label: item.label, provider: item.provider, model: item.model };
  });
  if (new Set(connections.map(item => item.id)).size !== connections.length) throw companionError('invalid_response');
  return { connections, usage: safeUsage(data.usage), policyVersion: String(data.policyVersion ?? '1') };
}

function safeUsage(value) {
  if (!value || !Number.isInteger(value.used) || !Number.isInteger(value.limit) || value.used < 0 || value.limit < 0
    || !/^\d{4}-\d{2}-\d{2}$/.test(value.day ?? '')) throw companionError('invalid_response');
  return { used: value.used, limit: value.limit, day: value.day };
}

export function createNativeCompanion({ runtime = globalThis.chrome?.runtime, permissions = globalThis.chrome?.permissions,
  newId = () => globalThis.crypto.randomUUID(), timeoutMs = 95000, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let active = null;
  async function hasAccess() {
    if (!runtime?.connectNative || !permissions?.contains) return false;
    try { return await permissions.contains({ permissions: ['nativeMessaging'] }); } catch { return false; }
  }
  async function requestAccess() {
    // Call this directly from the person's click so Chrome retains its user gesture.
    if (!permissions?.request || !runtime?.connectNative) return false;
    try { return await permissions.request({ permissions: ['nativeMessaging'] }); } catch { return false; }
  }
  async function exchange(action, fields = {}, { signal } = {}) {
    if (signal?.aborted) throw companionError('cancelled');
    if (active) throw companionError('busy');
    const pending = {}; active = pending;
    try {
      if (!await hasAccess()) throw companionError('permission');
      if (signal?.aborted) throw companionError('cancelled');
      const id = newId();
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) throw companionError('invalid_request');
      return await new Promise((resolve, reject) => {
        let port, timer, settled = false;
        const finish = (error, data) => {
          if (settled) return; settled = true;
          clearTimer(timer); signal?.removeEventListener('abort', abort);
          try { port?.disconnect(); } catch {}
          if (error) reject(error); else resolve(data);
        };
        const abort = () => finish(companionError('cancelled'));
        try {
          port = runtime.connectNative(COMPANION_HOST);
          port.onMessage.addListener(reply => {
            if (!reply || reply.version !== COMPANION_VERSION || reply.id !== id || typeof reply.ok !== 'boolean') return finish(companionError('invalid_response'));
            if (!reply.ok) return finish(companionError(reply.error?.code));
            try {
              if (action !== 'review') return finish(null, safeStatus(reply.data));
              const data = reply.data;
              if (!data || typeof data.text !== 'string' || data.text.length > 32000 || !isApiProviderModel(data.provider, data.model)
                || data.model !== fields.model) return finish(companionError('invalid_response'));
              finish(null, { text: data.text, provider: data.provider, model: data.model, usage: safeUsage(data.usage),
                servedModel: API_MODEL_PATTERN.test(data.servedModel ?? '') ? data.servedModel : null });
            } catch { finish(companionError('invalid_response')); }
          });
          port.onDisconnect.addListener(() => { void runtime.lastError; finish(companionError('unavailable')); });
          signal?.addEventListener('abort', abort, { once: true });
          timer = setTimer(() => finish(companionError('timeout')), timeoutMs);
          if (signal?.aborted) return abort();
          port.postMessage({ version: COMPANION_VERSION, id, action, ...fields });
        } catch { finish(companionError('unavailable')); }
      });
    } finally { if (active === pending) active = null; }
  }
  return {
    requestAccess, hasAccess,
    status: options => exchange('status', {}, options),
    configure: ({ connectionId } = {}, options) => exchange('configure', connectionId ? { connectionId } : {}, options),
    remove: (connectionId, options) => exchange('remove', { connectionId }, options),
    review: ({ connectionId, model, stage, request }, options) => exchange('review', { connectionId, model, stage, request }, options),
  };
}
