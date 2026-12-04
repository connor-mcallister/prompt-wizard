import { REMINDER_KEY, REMINDER_ORIGINS } from '../core/site-reminder.js';

/** Optional site access is requested only by the explicit Enable action. */
export function createSiteReminderSettings({ document: doc = globalThis.document, api = globalThis.chrome } = {}) {
  const $ = id => doc.getElementById(id);
  const enableButton = $('site-reminder-enable'), disableButton = $('site-reminder-disable'), notice = $('site-reminder-status');
  const available = Boolean(api?.permissions?.request && api.permissions.contains && api.permissions.remove
    && api?.storage?.local?.get && api?.runtime?.sendMessage);
  let preference = false, origins = [], checking = false, operation = null, message = '', cleanupIncomplete = false;
  let epoch = 0, check = 0, pendingEnable = null, pendingDisable = null, refreshQueued = false, disposed = false;
  const granted = value => REMINDER_ORIGINS.filter(origin => Array.isArray(value) && value.includes(origin));
  function render() {
    enableButton.disabled = !available || checking || Boolean(operation) || preference && origins.length === REMINDER_ORIGINS.length;
    disableButton.disabled = !available || checking || operation === 'disable' || !cleanupIncomplete && !preference && !origins.length && operation !== 'enable';
    const status = message || (!available ? 'Open the installed Chrome extension to change this optional setting.'
      : checking ? 'Checking site reminder settings…'
      : preference && origins.length === REMINDER_ORIGINS.length ? `On for ${REMINDER_ORIGINS.length} supported chat sites. Use Hide on a page to dismiss its button.`
      : preference ? 'Site access is missing. Enable to allow the reminder again, or turn it off.'
      : 'Off · no reminder is added to chat pages.');
    if (notice.textContent !== status) notice.textContent = status;
  }
  async function refresh() {
    if (!available || disposed) { render(); return false; }
    if (operation) { refreshQueued = true; return false; }
    const ticket = ++check; checking = true; message = ''; render();
    try {
      const [stored, permissions] = await Promise.all([
        api.storage.local.get(REMINDER_KEY),
        Promise.all(REMINDER_ORIGINS.map(async origin => await api.permissions.contains({ origins: [origin] }) ? origin : null)),
      ]);
      if (ticket !== check || disposed || operation) return false;
      preference = stored?.[REMINDER_KEY] === true; origins = granted(permissions);
      if (!preference && !origins.length) cleanupIncomplete = false;
      return true;
    } catch {
      if (ticket === check && !disposed) message = 'Site reminder settings could not be checked. Try again when the extension is available.';
      return false;
    } finally { if (ticket === check && !disposed) { checking = false; render(); } }
  }
  function settle(ticket) {
    if (ticket !== epoch || disposed) return;
    operation = null; render();
    if (refreshQueued) { refreshQueued = false; void refresh(); }
  }
  function enable() {
    if (!available || checking || operation || disposed) return Promise.resolve(false);
    const ticket = ++epoch; ++check; operation = 'enable'; message = 'Allow the supported chat sites in Chrome to enable the reminder. You can cancel.'; render();
    // Keep this call before every await: Chrome binds requests to a user gesture.
    let permission;
    try { permission = api.permissions.request({ origins: [...REMINDER_ORIGINS] }); }
    catch { permission = Promise.reject(new Error('Permission request unavailable')); }
    const work = (async () => {
      try {
        const allowed = await permission;
        if (ticket !== epoch || disposed) return false;
        if (!allowed) { message = 'Site access was not allowed. The reminder has not been enabled.'; return false; }
        origins = [...REMINDER_ORIGINS];
        const result = await api.runtime.sendMessage({ type: 'SET_SITE_REMINDER', enabled: true });
        if (ticket !== epoch || disposed) return false;
        if (result?.ok !== true || result.enabled !== true) throw new Error('Enable unavailable');
        preference = true; origins = granted(result.grantedOrigins); cleanupIncomplete = false; message = '';
        return true;
      } catch {
        if (ticket === epoch && !disposed) message = 'The reminder could not be enabled. Try Enable again; your prompt work is unchanged.';
        return false;
      } finally { if (pendingEnable === work) pendingEnable = null; settle(ticket); }
    })();
    pendingEnable = work;
    return work;
  }
  function disable() {
    if (!available || disposed) return Promise.resolve(false);
    if (pendingDisable) return pendingDisable;
    const earlierEnable = pendingEnable;
    const ticket = ++epoch; ++check; checking = false; operation = 'disable';
    message = earlierEnable ? 'Turning off… finish or cancel the Chrome permission prompt first.' : 'Turning off the reminder and removing its site access…'; render();
    // Defer this non-gesture work so synchronous failures from an invalidated
    // extension cannot reach finally before the promise binding is initialized.
    const work = Promise.resolve().then(async () => {
      let updated = false, removed = false;
      try {
        // A late grant/enable must finish before this final disable and removal.
        // This leaves the last deliberate choice in control of background state.
        if (earlierEnable) await earlierEnable;
        try {
          const result = await api.runtime.sendMessage({ type: 'SET_SITE_REMINDER', enabled: false });
          updated = result?.ok === true && result.enabled === false;
        } catch { /* Still remove this feature's optional origins below. */ }
        try { await api.permissions.remove({ origins: [...REMINDER_ORIGINS] }); } catch { /* Verify actual access below, even if removal was a no-op. */ }
        try {
          removed = !(await Promise.all(REMINDER_ORIGINS.map(origin => api.permissions.contains({ origins: [origin] })))).some(Boolean);
        } catch { /* Report unconfirmed removal without raw errors. */ }
        if (ticket !== epoch || disposed) return false;
        if (updated) preference = false;
        if (removed) origins = [];
        cleanupIncomplete = !updated || !removed;
        message = updated && removed ? 'Off · the reminder and its optional chat-site access were removed.'
          : removed ? 'Chat-site access was removed, but the setting could not be confirmed. Refresh a chat page if its button remains, or try Turn off again.'
            : updated ? 'The reminder is off. Chrome could not remove its site access; try Turn off again or use Chrome extension settings.'
              : 'The reminder could not be fully turned off. Try again or remove its site access in Chrome extension settings.';
        return updated && removed;
      } finally { if (pendingDisable === work) pendingDisable = null; settle(ticket); }
    });
    pendingDisable = work;
    return work;
  }
  const storageChanged = (changes, area) => { if (area === 'local' && Object.hasOwn(changes ?? {}, REMINDER_KEY)) void refresh(); };
  const permissionsChanged = () => { void refresh(); };
  api?.storage?.onChanged?.addListener(storageChanged);
  api?.permissions?.onAdded?.addListener(permissionsChanged);
  api?.permissions?.onRemoved?.addListener(permissionsChanged);
  enableButton.addEventListener('click', enable); disableButton.addEventListener('click', disable);
  render();
  const ready = refresh();
  return { ready, refresh, enable, disable, dispose() {
    disposed = true; ++epoch; ++check;
    api?.storage?.onChanged?.removeListener(storageChanged);
    api?.permissions?.onAdded?.removeListener(permissionsChanged);
    api?.permissions?.onRemoved?.removeListener(permissionsChanged);
  } };
}
