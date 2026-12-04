/** Fixed public chat pages. Prompt content is never put into their URLs.
 * Composer metadata adapts the contributor's destinations.js; broad fallback
 * selectors are intentionally excluded. Changed sites recover via manual paste.
 */
export const CHAT_DESTINATIONS = Object.freeze([
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', paths: ['/'],
    composerSelectors: ['#prompt-textarea', 'textarea[data-testid="prompt-textarea"]', 'div[contenteditable="true"][data-testid="prompt-textarea"]'] },
  { id: 'claude', label: 'Claude', url: 'https://claude.ai/new', paths: ['/new', '/'],
    composerSelectors: ['div.ProseMirror[contenteditable="true"][data-placeholder]', 'div.ProseMirror[contenteditable="true"][role="textbox"]'] },
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app', paths: ['/app'],
    composerSelectors: ['rich-textarea div.ql-editor[contenteditable="true"]', 'rich-textarea [contenteditable="true"][role="textbox"]'] },
  { id: 'copilot', label: 'Microsoft Copilot', url: 'https://copilot.com/', paths: ['/'],
    composerSelectors: ['textarea#userInput', 'textarea[data-testid="composer-input"]'] },
  { id: 'perplexity', label: 'Perplexity', url: 'https://www.perplexity.ai/', paths: ['/'],
    composerSelectors: ['textarea#ask-input', '[contenteditable="true"]#ask-input'] },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://chat.deepseek.com/', paths: ['/', '/a/chat'],
    composerSelectors: ['textarea#chat-input', 'textarea[data-testid="chat-input"]'] },
  { id: 'qwen', label: 'Qwen', url: 'https://chat.qwen.ai/', paths: ['/'],
    composerSelectors: ['textarea#chat-input', 'textarea[data-testid="chat-input"]', '[data-testid="chat-input"] textarea'] },
  { id: 'grok', label: 'Grok', url: 'https://grok.com/', paths: ['/'],
    composerSelectors: ['textarea[aria-label="Ask Grok anything"]', 'textarea[placeholder="Ask anything"]', 'div.ProseMirror[contenteditable="true"][role="textbox"]'] },
].map(item => Object.freeze({ ...item, origin: `${new URL(item.url).origin}/*`,
  paths: Object.freeze(item.paths), composerSelectors: Object.freeze(item.composerSelectors) })));

export const chatDestination = id => CHAT_DESTINATIONS.find(item => item.id === id) ?? null;

/** Autofill is limited to known blank-chat routes, never login or old threads. */
export function isChatDestinationUrl(id, value) {
  const destination = chatDestination(id);
  if (!destination) return false;
  try {
    const url = new URL(value), canonical = new URL(destination.url);
    const pathname = url.pathname.replace(/\/$/, '') || '/';
    return url.protocol === 'https:' && url.origin === canonical.origin && !url.username && !url.password
      && !url.search && !url.hash && destination.paths.includes(pathname);
  } catch { return false; }
}

/** Opens a website in this Chrome profile; no account action or form submission. */
export async function openBrowserChat(id, tabs = globalThis.chrome?.tabs) {
  const destination = chatDestination(id);
  if (!destination) throw new Error('Choose a listed chat service.');
  if (!tabs?.create) throw new Error('Open the installed Chrome extension to open a chat tab.');
  await tabs.create({ url: destination.url, active: true });
  return destination;
}
