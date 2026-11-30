/** Fixed public chat pages. Prompt content is never put into their URLs. */
export const CHAT_DESTINATIONS = Object.freeze([
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'claude', label: 'Claude', url: 'https://claude.ai/new' },
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app' },
  { id: 'copilot', label: 'Microsoft Copilot', url: 'https://copilot.com/' },
  { id: 'perplexity', label: 'Perplexity', url: 'https://www.perplexity.ai/' },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
  { id: 'qwen', label: 'Qwen', url: 'https://chat.qwen.ai/' },
].map(Object.freeze));

export const chatDestination = id => CHAT_DESTINATIONS.find(item => item.id === id) ?? null;

/** Opens a website in this Chrome profile; no account action or form submission. */
export async function openBrowserChat(id, tabs = globalThis.chrome?.tabs) {
  const destination = chatDestination(id);
  if (!destination) throw new Error('Choose a listed chat service.');
  if (!tabs?.create) throw new Error('Open the installed Chrome extension to open a chat tab.');
  await tabs.create({ url: destination.url, active: true });
  return destination;
}
