import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHAT_DESTINATIONS, chatDestination, openBrowserChat, isChatDestinationUrl } from '../extension/core/browser-handoff.js';

test('browser destinations preserve all seven services and add Grok without prompt parameters', async () => {
  const record = JSON.parse(await readFile(new URL('../reviews/v0.16.6/destination-sources.json', import.meta.url), 'utf8'));
  assert.equal(CHAT_DESTINATIONS.length, 8);
  assert.equal(new Set(CHAT_DESTINATIONS.map(item => item.id)).size, 8);
  assert.deepEqual(CHAT_DESTINATIONS.map(({ id, url }) => ({ id, url })), record.destinations.map(({ id, url }) => ({ id, url })));
  for (const destination of CHAT_DESTINATIONS) {
    const url = new URL(destination.url);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.search, ''); assert.equal(url.hash, '');
    assert.equal(url.username, ''); assert.equal(url.password, '');
    assert.equal(chatDestination(destination.id), destination);
    assert.ok(Object.isFrozen(destination));
    assert.ok(Object.isFrozen(destination.composerSelectors));
    assert.ok(Object.isFrozen(destination.paths));
    assert.equal(destination.origin, `${url.origin}/*`);
    assert.equal(isChatDestinationUrl(destination.id, destination.url), true);
  }
  assert.ok(Object.isFrozen(CHAT_DESTINATIONS));
  assert.throws(() => { CHAT_DESTINATIONS[0].url += '?prompt=must-not-be-added'; }, TypeError);
});

test('autofill refuses login, old conversations, query links, unrelated origins and generic selectors', async () => {
  for (const [id, url] of [
    ['chatgpt', 'https://chatgpt.com/c/old-thread'], ['chatgpt', 'https://chatgpt.com/auth/login'],
    ['claude', 'https://claude.ai/chat/old-thread'], ['gemini', 'https://gemini.google.com/app/old-thread'],
    ['grok', 'https://grok.com/chat/old-thread'], ['deepseek', 'https://chat.deepseek.com/a/chat/s/old'],
    ['qwen', 'https://chat.qwen.ai/c/old'], ['perplexity', 'https://perplexity.ai/'],
    ['chatgpt', 'https://chatgpt.com/?q=private'], ['chatgpt', 'https://chatgpt.com/#old'],
    ['chatgpt', 'https://chatgpt.com.attacker.invalid/'], ['chatgpt', 'http://chatgpt.com/'],
    ['chatgpt', 'https://name:password@chatgpt.com/'], ['other', 'https://chatgpt.com/']
  ]) assert.equal(isChatDestinationUrl(id, url), false, url);
  for (const site of CHAT_DESTINATIONS) {
    assert.ok(site.composerSelectors.length);
    for (const selector of site.composerSelectors) assert.equal(['textarea', '[contenteditable="true"]', '[role="textbox"]'].includes(selector), false);
  }
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  for (const site of CHAT_DESTINATIONS) assert.ok(manifest.optional_host_permissions.includes(site.origin));
  assert.ok(CHAT_DESTINATIONS.some(site => site.id === 'qwen'));
  assert.ok(CHAT_DESTINATIONS.some(site => site.id === 'grok'));
});

test('opening each service creates only its web tab with no prompt or model payload', async () => {
  const calls = [];
  const tabs = { create: async options => { calls.push(options); return { id: 123 }; } };
  for (const destination of CHAT_DESTINATIONS) {
    assert.equal(await openBrowserChat(destination.id, tabs), destination);
    assert.deepEqual(calls.at(-1), { url: destination.url, active: true });
    assert.deepEqual(Object.keys(calls.at(-1)).sort(), ['active', 'url']);
  }
  assert.equal(calls.length, CHAT_DESTINATIONS.length);
});

test('unlisted URLs, prompt-bearing IDs and desktop protocols cannot trigger navigation', async () => {
  let opens = 0;
  const tabs = { create: async () => { opens++; } };
  for (const id of [null, undefined, '', 'other', '__proto__', 'constructor', 'https://attacker.example/',
    'https://chatgpt.com/?q=private-prompt', 'chatgpt?prompt=private-prompt', 'claude://claude.ai/new', 'file:///private']) {
    assert.equal(chatDestination(id), null);
    await assert.rejects(openBrowserChat(id, tabs), /listed chat service/);
  }
  assert.equal(opens, 0);
});

test('missing browser integration and tab-opening failures reject for deliberate UI recovery', async () => {
  await assert.rejects(openBrowserChat('chatgpt', null), /installed Chrome extension/);
  const error = new Error('Fictional tab creation failure');
  await assert.rejects(openBrowserChat('chatgpt', { create: async () => { throw error; } }), value => value === error);
});
