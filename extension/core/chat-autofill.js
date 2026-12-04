import { chatDestination, isChatDestinationUrl } from './browser-handoff.js';
import { prepareComposer, commitComposer, cancelComposer } from '../fill.js';

export const AUTOFILL_PORT_NAME = 'prompt-wizard-autofill-v1';
export const MAX_AUTOFILL_CHARS = 30000;

const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value);
const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every(key => keys.includes(key));
const wizardSender = (sender, api) => sender?.id === api.runtime.id
  && (sender.frameId === undefined || sender.frameId === 0)
  && typeof sender.url === 'string' && sender.url.split(/[?#]/)[0] === api.runtime.getURL('wizard.html');

/** Wait only for the newly created tab. Cancellation removes every listener. */
function waitForLoad(api, tabId, signal, timeoutMs) {
  return new Promise(resolve => {
    let finished = false, timer;
    const done = code => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      api.tabs.onUpdated?.removeListener(updated);
      api.tabs.onRemoved?.removeListener(removed);
      signal.removeEventListener('abort', aborted);
      resolve(code);
    };
    const updated = (id, change) => { if (id === tabId && change.status === 'complete') done('LOADED'); };
    const removed = id => { if (id === tabId) done('TAB_CLOSED'); };
    const aborted = () => done('CANCELLED');
    api.tabs.onUpdated?.addListener(updated);
    api.tabs.onRemoved?.addListener(removed);
    signal.addEventListener('abort', aborted, { once: true });
    timer = setTimeout(() => done('LOAD_TIMEOUT'), timeoutMs);
    timer.unref?.();
    if (signal.aborted) { done('CANCELLED'); return; }
    Promise.resolve().then(() => api.tabs.get(tabId)).then(tab => {
      if (tab?.status === 'complete') done('LOADED');
    }).catch(() => done('TAB_CLOSED'));
  });
}

/**
 * Two-phase, one-shot browser prefill. A prepared page receives no prompt until
 * the still-open wizard explicitly commits its current approved preview.
 * Port disconnect retires pending work. Nothing is persisted or logged here.
 */
export function createChatAutofillService(api = globalThis.chrome, {
  loadTimeoutMs = 20000, prepareTimeoutMs = 15000, approvalTimeoutMs = 15000,
  operationTimeoutMs = 55000, tokenFactory = () => globalThis.crypto.randomUUID(),
} = {}) {
  const sessions = new Set();

  function attach(port) {
    if (port?.name !== AUTOFILL_PORT_NAME) return false;
    if (!wizardSender(port.sender, api) || sessions.size >= 8) {
      try { port?.disconnect(); } catch {}
      return false;
    }
    let live = true, used = false, job = null;
    const session = { close: () => disconnect() };
    sessions.add(session);
    const post = message => {
      if (!live) return;
      try { port.postMessage(message); } catch { disconnect(); }
    };
    const current = state => live && job === state && !state.done && !state.abort.signal.aborted;
    const cleanupPage = async state => {
      if (!Number.isInteger(state.tabId)) return;
      try {
        await api.scripting.executeScript({ target: { tabId: state.tabId, frameIds: [0] },
          world: 'ISOLATED', func: cancelComposer, args: [state.token] });
      } catch { /* Closed, navigated or revoked pages need no further action. */ }
    };
    const finish = (state, code, filled = false) => {
      if (state.done) return;
      state.done = true;
      state.abort.abort();
      clearTimeout(state.deadline); clearTimeout(state.approval);
      if (state.updated) api.tabs.onUpdated?.removeListener(state.updated);
      if (state.removed) api.tabs.onRemoved?.removeListener(state.removed);
      if (job === state) job = null;
      // The token is also retired after pending prepare resolves (see prepare).
      void cleanupPage(state);
      post({ type: 'RESULT', requestId: state.id, ok: filled, filled,
        opened: state.opened, code });
    };
    async function destinationTab(state, samePage = false) {
      if (!current(state)) return null;
      if (!(await api.permissions.contains({ origins: [state.destination.origin] }))) {
        if (current(state)) finish(state, 'PERMISSION_DENIED');
        return null;
      }
      if (!current(state)) return null;
      const tab = await api.tabs.get(state.tabId);
      if (!current(state)) return null;
      if (!isChatDestinationUrl(state.destination.id, tab?.url) || tab.pendingUrl
        || samePage && tab.url !== state.preparedUrl) {
        finish(state, 'PAGE_CHANGED'); return null;
      }
      return tab;
    }
    async function prepare(state) {
      try {
        if (!(await api.permissions.contains({ origins: [state.destination.origin] }))) {
          if (current(state)) finish(state, 'PERMISSION_DENIED');
          return;
        }
        if (!current(state)) return;
        const tab = await api.tabs.create({ url: state.destination.url, active: true });
        if (!Number.isInteger(tab?.id) || tab.id < 0) {
          if (current(state)) finish(state, 'OPEN_FAILED'); return;
        }
        state.tabId = tab.id; state.opened = true;
        if (!current(state)) { void cleanupPage(state); return; }
        post({ type: 'OPENED', requestId: state.id, opened: true });
        const loaded = await waitForLoad(api, tab.id, state.abort.signal, loadTimeoutMs);
        if (!current(state)) return;
        if (loaded !== 'LOADED') { finish(state, loaded); return; }
        const checked = await destinationTab(state);
        if (!checked || !current(state)) return;
        state.preparedUrl = checked.url;
        state.phase = 'preparing';
        state.updated = (id, change) => {
          if (id === state.tabId && (change.status === 'loading' || change.url && change.url !== state.preparedUrl)) {
            finish(state, 'PAGE_CHANGED');
          }
        };
        state.removed = id => { if (id === state.tabId) finish(state, 'TAB_CLOSED'); };
        api.tabs.onUpdated?.addListener(state.updated);
        api.tabs.onRemoved?.addListener(state.removed);
        const result = await api.scripting.executeScript({ target: { tabId: state.tabId, frameIds: [0] },
          world: 'ISOLATED', func: prepareComposer,
          args: [[...state.destination.composerSelectors], state.token, prepareTimeoutMs] });
        if (!current(state)) { void cleanupPage(state); return; }
        const ready = result?.[0]?.result;
        if (ready?.ok !== true || ready.code !== 'READY') {
          finish(state, allowedPageCode(ready?.code)); return;
        }
        if (!(await destinationTab(state, true)) || !current(state)) return;
        state.phase = 'ready';
        state.approval = setTimeout(() => finish(state, 'APPROVAL_TIMEOUT'), approvalTimeoutMs);
        state.approval.unref?.();
        post({ type: 'READY', requestId: state.id, opened: true });
      } catch {
        if (current(state)) finish(state, state.opened ? 'AUTOFILL_UNAVAILABLE' : 'OPEN_FAILED');
      }
    }
    async function commit(state, text) {
      try {
        if (!(await destinationTab(state, true)) || !current(state)) return;
        const result = await api.scripting.executeScript({ target: { tabId: state.tabId, frameIds: [0] },
          world: 'ISOLATED', func: commitComposer,
          args: [text, [...state.destination.composerSelectors], state.token] });
        if (!current(state)) { void cleanupPage(state); return; }
        const filled = result?.[0]?.result;
        if (filled?.ok === true && filled.code === 'FILLED') finish(state, 'FILLED', true);
        else finish(state, allowedPageCode(filled?.code));
      } catch { if (current(state)) finish(state, 'AUTOFILL_UNAVAILABLE'); }
    }
    function receive(message) {
      if (!live || !message || !validId(message.requestId)) return;
      if (message.type === 'CANCEL') {
        if (job?.id === message.requestId) finish(job, 'CANCELLED');
        return;
      }
      if (message.type === 'PREPARE') {
        // A port is a single operation; old messages cannot revive a finished job.
        if (used) return;
        used = true;
        const destination = chatDestination(message.destinationId);
        if (!exactKeys(message, ['type', 'destinationId', 'requestId']) || !destination
          || !destination.origin || !destination.composerSelectors?.length) {
          post({ type: 'RESULT', requestId: message.requestId, ok: false, filled: false, opened: false, code: 'INVALID_REQUEST' });
          return;
        }
        const state = { id: message.requestId, token: tokenFactory(), destination,
          phase: 'opening', abort: new AbortController(), opened: false, done: false };
        job = state;
        state.deadline = setTimeout(() => finish(state, 'AUTOFILL_TIMEOUT'), operationTimeoutMs);
        state.deadline.unref?.();
        void prepare(state);
        return;
      }
      if (message.type === 'COMMIT' && job?.id === message.requestId && job.phase === 'ready') {
        const state = job;
        if (!exactKeys(message, ['type', 'requestId', 'text']) || typeof message.text !== 'string'
          || !message.text.trim() || message.text.length > MAX_AUTOFILL_CHARS) {
          finish(state, 'INVALID_REQUEST'); return;
        }
        state.phase = 'committing'; clearTimeout(state.approval);
        void commit(state, message.text);
      }
    }
    function disconnect() {
      if (!live) return;
      live = false;
      if (job) finish(job, 'CANCELLED');
      sessions.delete(session);
      port.onMessage.removeListener(receive);
      port.onDisconnect.removeListener(disconnect);
    }
    port.onMessage.addListener(receive);
    port.onDisconnect.addListener(disconnect);
    return true;
  }
  return { attach, close: () => { for (const session of [...sessions]) session.close(); } };
}

const PAGE_CODES = new Set(['INVALID_REQUEST', 'CANCELLED', 'PAGE_CHANGED', 'USER_INTERACTION',
  'NONEMPTY_COMPOSER', 'AMBIGUOUS_COMPOSER', 'NO_COMPOSER', 'NOT_ACCEPTED']);
const allowedPageCode = code => PAGE_CODES.has(code) ? code : 'AUTOFILL_UNAVAILABLE';
