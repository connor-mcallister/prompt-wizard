import { captureDraft, supportedProduct } from './capture.js';
import { createSiteReminderManager, isReminderUrl, REMINDER_KEY, REMINDER_ORIGINS } from './core/site-reminder.js';
import { createChatAutofillService } from './core/chat-autofill.js';

const wizardSender = (sender, api) => sender?.id === api.runtime.id && typeof sender?.url === 'string'
  && sender.url.split(/[?#]/)[0] === api.runtime.getURL('wizard.html');
const reminderSender = (sender, api) => sender?.id === api.runtime.id && sender?.frameId === 0
  && Number.isInteger(sender?.tab?.id) && sender.tab.id >= 0 && isReminderUrl(sender.url)
  && isReminderUrl(sender.tab.url) && new URL(sender.url).origin === new URL(sender.tab.url).origin;

/** Open only the wizard. Toolbar invocation never reads a draft. */
export async function openWizard(tab, api = chrome) {
  const query = Number.isInteger(tab?.id) ? `?sourceTabId=${tab.id}` : '';
  return api.tabs.create({ url: api.runtime.getURL(`wizard.html${query}`) });
}

/** No prompt or review content is retained by the service worker. */
export async function handleCapture(message, sender, api = chrome) {
  if (message?.type !== 'CAPTURE_DRAFT') return null;
  const wizard = api.runtime.getURL('wizard.html');
  const senderUrl = sender?.url?.split(/[?#]/)[0];
  if (sender?.id !== api.runtime.id || senderUrl !== wizard) {
    return { ok: false, code: 'UNAUTHORIZED_SENDER', message: 'Capture must be requested from the AI Librarian wizard.' };
  }
  if (!Number.isInteger(message.sourceTabId) || message.sourceTabId < 0) {
    return { ok: false, code: 'NO_SOURCE_TAB', message: 'Open the wizard using its toolbar button on ChatGPT or Gemini, or paste a draft here.' };
  }
  try {
    const tab = await api.tabs.get(message.sourceTabId);
    if (!supportedProduct(tab.url)) {
      return { ok: false, code: 'UNSUPPORTED_SITE', message: 'The source tab is unavailable or unsupported. Reopen from ChatGPT or Gemini, or paste your draft.' };
    }
    const result = await api.scripting.executeScript({
      target: { tabId: message.sourceTabId, frameIds: [0] },
      func: captureDraft
    });
    return result?.[0]?.result ?? {
      ok: false, code: 'CAPTURE_FAILED', message: 'The page did not return a draft. Paste it here instead.'
    };
  } catch {
    // Avoid logging page contents, URL query parameters, or browser errors that
    // might include user data. A lost activeTab grant is recoverable by reopening.
    return {
      ok: false, code: 'CAPTURE_UNAVAILABLE',
      message: 'Capture is unavailable. The source tab may have closed or changed. Reopen the wizard from that page, or paste your draft.'
    };
  }
}

/** The page reminder can only open the wizard; it cannot configure or capture. */
export async function handleSiteReminder(message, sender, api = globalThis.chrome, manager = createSiteReminderManager(api)) {
  if (!['SET_SITE_REMINDER', 'GET_SITE_REMINDER_STATUS', 'OPEN_LIBRARIAN'].includes(message?.type)) return null;
  const ownWizard = wizardSender(sender, api), ownReminder = reminderSender(sender, api);
  if (message.type === 'SET_SITE_REMINDER') {
    if (!ownWizard || typeof message.enabled !== 'boolean') return { ok: false, code: 'UNAUTHORIZED_SENDER', message: 'Change site reminders in the Librarian settings.' };
    try { return { ok: true, ...await manager.setEnabled(message.enabled) }; }
    catch { return { ok: false, code: 'REMINDER_UNAVAILABLE', message: 'Site reminders could not be updated. Try again.' }; }
  }
  if (message.type === 'GET_SITE_REMINDER_STATUS') {
    if (!ownWizard && !ownReminder) return { ok: false, code: 'UNAUTHORIZED_SENDER', enabled: false };
    try { const state = await manager.status(); return { ok: true, enabled: state.enabled }; }
    catch { return { ok: false, enabled: false, code: 'REMINDER_UNAVAILABLE' }; }
  }
  if (!ownReminder) return { ok: false, code: 'UNAUTHORIZED_SENDER', message: 'Open the Librarian from a supported chat page or its toolbar button.' };
  try {
    if (!(await manager.status()).enabled) return { ok: false, code: 'REMINDER_DISABLED', message: 'The site reminder is off. Use the toolbar button instead.' };
    // Only the authenticated sender's tab is used; a supplied tab ID is ignored.
    await openWizard({ id: sender.tab.id }, api);
    return { ok: true };
  } catch { return { ok: false, code: 'OPEN_UNAVAILABLE', message: 'The Librarian could not open. Use the toolbar button instead.' }; }
}

if (typeof chrome !== 'undefined' && chrome.action?.onClicked && chrome.runtime?.onMessage) {
  const autofill = createChatAutofillService(chrome);
  chrome.runtime.onConnect?.addListener(port => autofill.attach(port));
  const reminder = createSiteReminderManager(chrome);
  const syncReminder = options => { void reminder.sync(options).catch(() => {}); };
  syncReminder();
  chrome.runtime.onInstalled?.addListener(() => syncReminder({ injectExisting: true }));
  chrome.runtime.onStartup?.addListener(() => syncReminder());
  chrome.permissions?.onAdded?.addListener(() => syncReminder());
  chrome.permissions?.onRemoved?.addListener(change => {
    if (change.origins?.some(origin => REMINDER_ORIGINS.includes(origin))) {
      // Retire immediately, even if a later grant returns before queued sync.
      void reminder.setEnabled(false).catch(() => {});
    } else syncReminder();
  });
  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area === 'local' && Object.hasOwn(changes, REMINDER_KEY)) syncReminder({ cleanup: changes[REMINDER_KEY].newValue !== true });
  });
  chrome.action.onClicked.addListener(tab => { void openWizard(tab); });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (['SET_SITE_REMINDER', 'GET_SITE_REMINDER_STATUS', 'OPEN_LIBRARIAN'].includes(message?.type)) {
      handleSiteReminder(message, sender, chrome, reminder).then(sendResponse).catch(() => sendResponse({ ok: false, code: 'REMINDER_UNAVAILABLE' }));
      return true;
    }
    if (message?.type !== 'CAPTURE_DRAFT') return false;
    handleCapture(message, sender).then(sendResponse).catch(() => sendResponse({
      ok: false, code: 'CAPTURE_UNAVAILABLE', message: 'Capture is unavailable. Paste your draft instead.'
    }));
    return true;
  });
}
