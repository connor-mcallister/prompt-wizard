import { captureDraft, supportedProduct } from './capture.js';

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

if (typeof chrome !== 'undefined' && chrome.action?.onClicked && chrome.runtime?.onMessage) {
  chrome.action.onClicked.addListener(tab => { void openWizard(tab); });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'CAPTURE_DRAFT') return false;
    handleCapture(message, sender).then(sendResponse).catch(() => sendResponse({
      ok: false, code: 'CAPTURE_UNAVAILABLE', message: 'Capture is unavailable. Paste your draft instead.'
    }));
    return true;
  });
}
