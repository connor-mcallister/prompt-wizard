import { chatDestination } from './browser-handoff.js';

/** A live wizard connection is the lifetime of one explicit autofill attempt.
 * No prompt is supplied to PREPARE. Only a still-current READY may send COMMIT.
 * Disconnect/cancel never removes or rewrites text already placed on the site.
 */
export function createChatAutofillClient({ runtime = globalThis.chrome?.runtime,
  timeoutMs = 60000, newId = () => globalThis.crypto.randomUUID() } = {}) {
  function fill({ destinationId, text, isCurrent = () => false, signal } = {}) {
    const failure = code => ({ ok: false, filled: false, opened: false, code });
    const current = () => { try { return !signal?.aborted && isCurrent() === true; } catch { return false; } };
    if (!chatDestination(destinationId) || typeof text !== 'string' || !text.trim() || text.length > 30000) return Promise.resolve(failure('INVALID_REQUEST'));
    if (!current()) return Promise.resolve(failure('CANCELLED'));
    if (!runtime?.connect) return Promise.resolve(failure('UNAVAILABLE'));
    return new Promise(resolve => {
      let port = null, finished = false, opened = false, committed = false, timer = null, heartbeat = null;
      const requestId = newId();
      const finish = (result, cancel = false) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        clearInterval(heartbeat);
        signal?.removeEventListener('abort', abort);
        if (cancel) { try { port?.postMessage({ type: 'CANCEL', requestId }); } catch {} }
        port?.onMessage?.removeListener(receive);
        port?.onDisconnect?.removeListener(disconnect);
        try { port?.disconnect(); } catch {}
        resolve({ ...result, opened: result.opened === true || opened });
      };
      const abort = () => finish({ ...failure('CANCELLED'), opened }, true);
      const disconnect = () => {
        // Read the API error to avoid Chrome's unchecked runtime-error warning.
        void runtime.lastError;
        finish({ ...failure('UNAVAILABLE'), opened });
      };
      const receive = message => {
        if (finished || message?.requestId !== requestId) return;
        opened ||= message.opened === true;
        if (!current()) { abort(); return; }
        if (message.type === 'READY') {
          if (committed) return;
          committed = true;
          try { port.postMessage({ type: 'COMMIT', requestId, text }); }
          catch { disconnect(); }
          return;
        }
        if (message.type !== 'RESULT') return;
        const filled = committed && message.ok === true && message.filled === true && message.code === 'FILLED';
        const codes = ['OPEN_FAILED', 'LOAD_TIMEOUT', 'PAGE_CHANGED', 'PERMISSION_DENIED', 'CANCELLED',
          'INVALID_REQUEST', 'BUSY', 'NONEMPTY_COMPOSER', 'AMBIGUOUS_COMPOSER', 'NO_COMPOSER',
          'USER_INTERACTION', 'NOT_ACCEPTED', 'EXPIRED', 'UNAVAILABLE', 'TAB_CLOSED',
          'APPROVAL_TIMEOUT', 'AUTOFILL_TIMEOUT', 'AUTOFILL_UNAVAILABLE'];
        finish({ ok: filled, filled, opened, code: filled ? 'FILLED' : codes.includes(message.code) ? message.code : 'UNAVAILABLE' });
      };
      signal?.addEventListener('abort', abort, { once: true });
      if (!current()) { abort(); return; }
      try {
        port = runtime.connect({ name: 'prompt-wizard-autofill-v1' });
        port.onMessage.addListener(receive);
        port.onDisconnect.addListener(disconnect);
        timer = setTimeout(() => finish({ ...failure('LOAD_TIMEOUT'), opened }, true), timeoutMs);
        // Periodic messages keep the MV3 worker alive during bounded load/probe
        // waits. They contain only the operation ID, never prompt content.
        heartbeat = setInterval(() => {
          if (!current()) { abort(); return; }
          try { port.postMessage({ type: 'PING', requestId }); } catch { disconnect(); }
        }, 10000);
        port.postMessage({ type: 'PREPARE', destinationId, requestId });
      } catch { finish(failure('UNAVAILABLE'), true); }
    });
  }
  return { fill };
}
