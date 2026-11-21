/**
 * Deliberate, one-shot draft read. This function is injected by Chrome; it must
 * be self-contained. It installs no event listeners and never reads body text,
 * conversation messages, model selectors, hidden editors, or other frames.
 * Site selectors are best-effort adapters and require live verification.
 */
export function captureDraft() {
  const fail = (code, message) => ({ ok: false, code, message });
  let url;
  try { url = new URL(location.href); }
  catch { return fail('UNSUPPORTED_SITE', 'This page is not supported. Paste your draft instead.'); }
  const products = {
    'chatgpt.com': 'ChatGPT',
    'chat.openai.com': 'ChatGPT',
    'gemini.google.com': 'Gemini'
  };
  const product = url.protocol === 'https:' ? products[url.hostname] : null;
  if (!product) return fail('UNSUPPORTED_SITE', 'Direct capture supports ChatGPT and Gemini. Paste your draft instead.');
  const selectors = product === 'ChatGPT' ? [
    '#prompt-textarea',
    'textarea[data-testid="prompt-textarea"]',
    'div[contenteditable="true"][data-testid="prompt-textarea"]',
    'textarea[placeholder="Message ChatGPT"]'
  ] : [
    'rich-textarea div.ql-editor[contenteditable="true"]',
    'rich-textarea [contenteditable="true"][role="textbox"]',
    'textarea[aria-label="Enter a prompt here"]',
    '.input-area [contenteditable="true"][role="textbox"]'
  ];
  const candidates = new Set();
  for (const selector of selectors) {
    for (const node of document.querySelectorAll(selector)) {
      const editable = node.tagName === 'TEXTAREA' || node.isContentEditable;
      if (!editable || node.disabled || node.readOnly || node.hidden || node.closest('[aria-hidden="true"], [inert]')) continue;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || node.getClientRects().length === 0) continue;
      candidates.add(node);
    }
  }
  if (candidates.size === 0) return fail('NO_COMPOSER', 'No visible draft field was found. Paste your draft into the wizard.');
  if (candidates.size > 1) return fail('AMBIGUOUS_COMPOSER', 'More than one draft field is visible. Paste the draft you want reviewed.');
  const node = [...candidates][0];
  const prompt = node.tagName === 'TEXTAREA' ? node.value : node.innerText;
  if (typeof prompt !== 'string' || !prompt.trim()) return fail('EMPTY_DRAFT', 'The draft field is empty. Type a draft on the site or paste one here.');
  if (prompt.length > 100000) return fail('DRAFT_TOO_LARGE', 'This draft exceeds the prototype capture limit of 100,000 characters. Paste a shorter excerpt.');
  return {
    ok: true,
    prompt,
    product,
    modelLabel: null,
    identityStatus: 'unknown',
    capturedAt: new Date().toISOString(),
    source: 'manual_capture'
  };
}

export function supportedProduct(href) {
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:') return null;
    return { 'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT', 'gemini.google.com': 'Gemini' }[url.hostname] ?? null;
  } catch { return null; }
}
