/* Quiet, opt-in launcher only. This classic content script never reads a draft,
 * conversation, editor, model selector or website storage. */
(() => {
  const KEY = 'promptWizardSiteReminderV1';
  const INSTANCE = '__promptWizardSiteReminderV1';
  const api = globalThis.chrome;
  const hosts = new Set(['chatgpt.com', 'claude.ai', 'gemini.google.com', 'copilot.com',
    'www.perplexity.ai', 'chat.deepseek.com', 'chat.qwen.ai']);
  if (window.top !== window || location.protocol !== 'https:' || !hosts.has(location.hostname)
    || !api?.storage?.local?.get || !api?.runtime?.sendMessage) return;

  const previous = globalThis[INSTANCE];
  if (previous?.wake) { void previous.wake(); return; }
  let host = null, openButton = null, status = null, generation = 0;
  let dismissed = false, retired = false, enabled = false, pendingOpen = false;
  const current = ticket => ticket === generation && !retired && !dismissed;
  const remove = () => { host?.remove(); host = null; openButton = null; status = null; enabled = false; };
  const retire = () => { generation++; retired = true; remove(); };

  async function launch(event) {
    event.stopPropagation();
    if (pendingOpen || !enabled || retired || dismissed || !host) return;
    pendingOpen = true; const ticket = generation, button = openButton;
    button.disabled = true; status.textContent = '';
    try {
      const response = await api.runtime.sendMessage({ type: 'OPEN_LIBRARIAN' });
      if (current(ticket) && response?.ok !== true) throw new Error('Unavailable');
    } catch {
      if (current(ticket) && host) {
        status.textContent = 'Could not open. Try again or use the toolbar.';
        button.title = 'Try again, or open AI Librarian from Chrome’s extensions toolbar.';
      }
    } finally {
      pendingOpen = false;
      if (openButton) openButton.disabled = false;
    }
  }

  function mount() {
    if (host || retired || dismissed) return;
    const parent = document.body ?? document.documentElement;
    if (!parent) return;
    host = document.createElement('div');
    host.id = 'prompt-wizard-site-reminder';
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial!important;position:fixed!important;left:calc(12px + env(safe-area-inset-left,0px))!important;bottom:calc(76px + env(safe-area-inset-bottom,0px))!important;z-index:2147483000!important;max-width:calc(100vw - 24px)!important;pointer-events:auto!important;color-scheme:light;}
      *,*::before,*::after{box-sizing:border-box}
      .reminder{display:inline-flex;align-items:center;max-width:100%;border:1px solid #b6c9bd;border-radius:999px;background:#f8fbf8;color:#245e4c;box-shadow:0 2px 7px #173c2920;font:12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif}
      button{all:unset;box-sizing:border-box;cursor:pointer;color:inherit;font:inherit;min-height:34px;display:inline-flex;align-items:center;justify-content:center}
      button:focus-visible{outline:2px solid #245e4c;outline-offset:3px;border-radius:6px}
      button:disabled{cursor:wait;opacity:.65}
      .open{gap:6px;padding:6px 10px;font-weight:600;border-radius:999px 0 0 999px}
      .hide{width:28px;padding:4px;border-left:1px solid #dbe6de;border-radius:0 999px 999px 0;font-size:16px}
      .status{max-width:190px;margin:5px 0 0;padding:5px 7px;border:1px solid #dbe6de;border-radius:6px;background:#f8fbf8;color:#345547;font:11px/1.4 system-ui,sans-serif}
      .status:empty{display:none}
      @media(max-width:480px){:host{left:calc(8px + env(safe-area-inset-left,0px))!important;max-width:calc(100vw - 16px)!important}.open{padding:6px 8px}.status{max-width:170px}}
    `;
    const group = document.createElement('div'); group.className = 'reminder';
    openButton = document.createElement('button'); openButton.type = 'button'; openButton.className = 'open'; openButton.disabled = pendingOpen;
    openButton.setAttribute('aria-label', 'Open AI Librarian prompt tool');
    openButton.title = 'Open AI Librarian. Your draft stays on this site until you choose to capture or paste it.';
    const icon = document.createElement('span'); icon.setAttribute('aria-hidden', 'true'); icon.textContent = '▤';
    const label = document.createElement('span'); label.textContent = 'Librarian';
    openButton.append(icon, label); openButton.addEventListener('click', launch);
    const hide = document.createElement('button'); hide.type = 'button'; hide.className = 'hide'; hide.textContent = '×';
    hide.setAttribute('aria-label', 'Hide Librarian reminder on this page'); hide.title = 'Hide for this page. Reload to show it again.';
    hide.addEventListener('click', event => { event.stopPropagation(); dismissed = true; retire(); });
    status = document.createElement('div'); status.className = 'status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    group.append(openButton, hide); shadow.append(style, group, status);
    // Contain only this widget's interaction; there are no listeners on the
    // website document, inputs or keyboard stream.
    for (const type of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) shadow.addEventListener(type, event => event.stopPropagation());
    parent.append(host);
  }

  async function refresh() {
    const ticket = ++generation;
    try {
      const preference = await api.storage.local.get(KEY);
      if (!current(ticket)) return;
      if (preference?.[KEY] !== true) { remove(); return; }
      const permission = await api.runtime.sendMessage({ type: 'GET_SITE_REMINDER_STATUS' });
      if (!current(ticket)) return;
      if (permission?.ok !== true || permission.enabled !== true) { remove(); return; }
      enabled = true; mount();
    } catch { if (current(ticket)) remove(); }
  }

  const controller = { wake() { if (dismissed) return; retired = false; return refresh(); } };
  globalThis[INSTANCE] = controller;
  api.runtime.onMessage?.addListener((message, sender) => {
    if (sender?.id === api.runtime.id && message?.type === 'REMOVE_SITE_REMINDER') retire();
    return false;
  });
  api.storage.onChanged?.addListener((changes, area) => {
    if (area !== 'local' || !Object.prototype.hasOwnProperty.call(changes, KEY)) return;
    if (changes[KEY]?.newValue !== true) retire();
    else if (!retired && !dismissed) void refresh();
  });
  void refresh();
})();
