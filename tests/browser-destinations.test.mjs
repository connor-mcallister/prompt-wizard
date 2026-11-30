import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHAT_DESTINATIONS, chatDestination, openBrowserChat } from '../extension/core/browser-handoff.js';

test('browser destinations remain seven fixed HTTPS addresses without prompt parameters', async () => {
  const record = JSON.parse(await readFile(new URL('../reviews/v0.16.4/destination-sources.json', import.meta.url), 'utf8'));
  assert.equal(CHAT_DESTINATIONS.length, 7);
  assert.equal(new Set(CHAT_DESTINATIONS.map(item => item.id)).size, 7);
  assert.deepEqual(CHAT_DESTINATIONS.map(({ id, url }) => ({ id, url })), record.destinations.map(({ id, url }) => ({ id, url })));
  for (const destination of CHAT_DESTINATIONS) {
    const url = new URL(destination.url);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.search, ''); assert.equal(url.hash, '');
    assert.equal(url.username, ''); assert.equal(url.password, '');
    assert.equal(chatDestination(destination.id), destination);
    assert.ok(Object.isFrozen(destination));
  }
  assert.ok(Object.isFrozen(CHAT_DESTINATIONS));
  assert.throws(() => { CHAT_DESTINATIONS[0].url += '?prompt=must-not-be-added'; }, TypeError);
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
