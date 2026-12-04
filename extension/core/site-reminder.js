import { CHAT_DESTINATIONS } from './browser-handoff.js';

export const REMINDER_KEY = 'promptWizardSiteReminderV1';
export const REMINDER_SCRIPT_ID = 'prompt-wizard-site-reminder';
// Keep the v0.16.5 grant set stable. Adding a handoff destination must not turn
// off an existing reminder preference by silently requiring another host grant.
const REMINDER_DESTINATIONS = new Set(['chatgpt', 'claude', 'gemini', 'copilot', 'perplexity', 'deepseek', 'qwen']);
export const REMINDER_ORIGINS = Object.freeze(CHAT_DESTINATIONS.filter(item => REMINDER_DESTINATIONS.has(item.id))
  .map(item => `${new URL(item.url).origin}/*`));

export function isReminderUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && REMINDER_ORIGINS.includes(`${url.origin}/*`);
  } catch { return false; }
}

/** Stores one opt-in boolean. No drafts, page text, URL history or network I/O. */
export function createSiteReminderManager(api = globalThis.chrome) {
  let queue = Promise.resolve(), pendingRequest = null;
  const enqueue = task => {
    const result = queue.catch(() => {}).then(task);
    queue = result.catch(() => {});
    return result;
  };
  const stored = async () => (await api.storage.local.get(REMINDER_KEY))[REMINDER_KEY] === true;
  const store = async enabled => {
    if ((await stored()) !== enabled) await api.storage.local.set({ [REMINDER_KEY]: enabled });
  };
  const grants = async () => (await Promise.all(REMINDER_ORIGINS.map(async origin => {
    try { return await api.permissions.contains({ origins: [origin] }) ? origin : null; }
    catch { return null; }
  }))).filter(Boolean);
  async function status() {
    const [preference, grantedOrigins] = await Promise.all([stored(), grants()]);
    return { enabled: (pendingRequest?.enabled ?? preference) && grantedOrigins.length === REMINDER_ORIGINS.length,
      grantedOrigins };
  }
  const registered = () => api.scripting.getRegisteredContentScripts({ ids: [REMINDER_SCRIPT_ID] });
  async function removeWidgets() {
    // IDs remain available after host access is revoked. Do not inspect their
    // URLs/titles or inject into them; this only addresses our existing listener.
    let tabs;
    try { tabs = await api.tabs.query({}); } catch { return; }
    await Promise.allSettled(tabs.filter(tab => Number.isInteger(tab.id)).map(tab =>
      api.tabs.sendMessage(tab.id, { type: 'REMOVE_SITE_REMINDER' }, { frameId: 0 })));
  }
  async function unregister(scripts, cleanup) {
    if (scripts.length) await api.scripting.unregisterContentScripts({ ids: [REMINDER_SCRIPT_ID] });
    if (scripts.length || cleanup) await removeWidgets();
  }
  const sameScript = script => script?.id === REMINDER_SCRIPT_ID && script.allFrames !== true
    && script.runAt === 'document_idle' && script.persistAcrossSessions !== false
    && JSON.stringify(script.js) === JSON.stringify(['site-reminder.js'])
    && JSON.stringify([...(script.matches ?? [])].sort()) === JSON.stringify([...REMINDER_ORIGINS].sort());

  async function reconcile({ injectExisting = false, cleanup = false } = {}) {
    let current = await status();
    let scripts = await registered();
    if (!current.enabled) {
      if (pendingRequest?.enabled && current.grantedOrigins.length !== REMINDER_ORIGINS.length) pendingRequest.enabled = false;
      // Revocation must not leave an opt-in that silently revives on later grants.
      await store(false);
      await unregister(scripts, cleanup);
      return { ...current, enabled: false };
    }
    const changed = scripts.length !== 1 || !sameScript(scripts[0]);
    if (changed) {
      await unregister(scripts, false);
      // A queued disable can retire this work while unregister is pending.
      current = await status();
      if (!current.enabled) { await store(false); await removeWidgets(); return current; }
      await api.scripting.registerContentScripts([{ id: REMINDER_SCRIPT_ID, matches: [...REMINDER_ORIGINS],
        js: ['site-reminder.js'], allFrames: false, runAt: 'document_idle', persistAcrossSessions: true }]);
    }
    current = await status();
    if (!current.enabled) { await store(false); await unregister(await registered(), true); return current; }
    if (injectExisting || changed) {
      let tabs;
      try { tabs = await api.tabs.query({ url: [...REMINDER_ORIGINS] }); } catch { tabs = []; }
      await Promise.allSettled(tabs.filter(tab => Number.isInteger(tab.id) && isReminderUrl(tab.url)).map(async tab => {
        if (!(await status()).enabled) return;
        await api.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: ['site-reminder.js'] });
      }));
    }
    current = await status();
    if (!current.enabled) { await store(false); await unregister(await registered(), true); }
    return current;
  }

  function setEnabled(enabled) {
    const request = { enabled: enabled === true };
    pendingRequest = request;
    return enqueue(async () => {
      try {
        const current = await status();
        // Skip stale enable intent if a later command arrived before this job.
        await store(current.enabled);
        return await reconcile({ injectExisting: request.enabled, cleanup: !request.enabled });
      } catch (error) {
        if (pendingRequest === request) {
          request.enabled = false;
          await store(false);
          try { await unregister(await registered(), true); } catch {}
        }
        throw error;
      } finally {
        if (pendingRequest === request) pendingRequest = null;
      }
    });
  }
  return { status, setEnabled, sync: options => enqueue(() => reconcile(options)) };
}
