import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { captureDraft, supportedProduct } from '../extension/capture.js';
import { openWizard, handleCapture } from '../extension/background.js';

function editor({ text = 'Draft only', textarea = false, hidden = false, disabled = false, invisible = false } = {}) {
  return {
    tagName: textarea ? 'TEXTAREA' : 'DIV', isContentEditable: !textarea,
    value: text, innerText: text, hidden, disabled, readOnly: false,
    closest: () => null, getClientRects: () => invisible ? [] : [{ width: 100, height: 30 }]
  };
}
function capture(href, matches) {
  const queried = [];
  const result = vm.runInNewContext(`(${captureDraft.toString()})()`, {
    location: { href }, URL, Date,
    document: { querySelectorAll(selector) { queried.push(selector); return matches[selector] ?? []; } },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' })
  });
  return { result: JSON.parse(JSON.stringify(result)), queried };
}

test('ChatGPT adapter reads only the current visible composer, preserving whitespace', () => {
  const node = editor({ text: '  Explain this\nwithout rewriting.  ' });
  const { result, queried } = capture('https://chatgpt.com/c/example', {
    '#prompt-textarea': [node], 'div[contenteditable="true"][data-testid="prompt-textarea"]': [node]
  });
  assert.equal(result.prompt, '  Explain this\nwithout rewriting.  ');
  assert.equal(result.product, 'ChatGPT');
  assert.equal(result.modelLabel, null);
  assert.equal(result.identityStatus, 'unknown');
  assert.ok(queried.every(q => !/body|article|conversation/.test(q)));
});

test('Gemini adapter reads its rich-textarea composer separately', () => {
  const { result, queried } = capture('https://gemini.google.com/app/example', {
    'rich-textarea div.ql-editor[contenteditable="true"]': [editor({ text: 'Compare these options.' })]
  });
  assert.equal(result.product, 'Gemini');
  assert.equal(result.prompt, 'Compare these options.');
  assert.ok(queried.every(q => !q.includes('#prompt-textarea')));
});

test('textarea fallback captures value, excludes hidden/disabled/zero-layout fields', () => {
  const visible = editor({ textarea: true, text: 'Find the bug.' });
  const { result } = capture('https://chatgpt.com/', {
    '#prompt-textarea': [editor({ hidden: true }), editor({ disabled: true }), editor({ invisible: true })],
    'textarea[placeholder="Message ChatGPT"]': [visible]
  });
  assert.equal(result.prompt, 'Find the bug.');
});

test('ambiguous composers fail closed; empty and missing drafts offer paste recovery', () => {
  assert.equal(capture('https://chatgpt.com/', { '#prompt-textarea': [editor(), editor()] }).result.code, 'AMBIGUOUS_COMPOSER');
  assert.equal(capture('https://chatgpt.com/', { '#prompt-textarea': [editor({ text: '\n  ' })] }).result.code, 'EMPTY_DRAFT');
  assert.equal(capture('https://gemini.google.com/', {}).result.code, 'NO_COMPOSER');
});

test('unsupported sites and deceptive hostnames are rejected before a DOM query', () => {
  for (const href of ['https://example.com', 'https://chatgpt.com.attacker.test/', 'http://chatgpt.com', 'chrome://extensions']) {
    const { result, queried } = capture(href, {});
    assert.equal(result.code, 'UNSUPPORTED_SITE');
    assert.equal(queried.length, 0);
    assert.equal(supportedProduct(href), null);
  }
});

function apiMock(overrides = {}) {
  const calls = [];
  const api = {
    runtime: { id: 'unit-test', getURL: path => `chrome-extension://unit-test/${path}` },
    tabs: {
      create: async options => { calls.push(['create', options]); return { id: 99 }; },
      get: async id => { calls.push(['get', id]); return { id, url: 'https://chatgpt.com/' }; }
    },
    scripting: { executeScript: async options => {
      calls.push(['execute', options]); return [{ result: { ok: true, prompt: 'manual only' } }];
    } }, ...overrides
  };
  return { api, calls };
}
const sender = { id: 'unit-test', url: 'chrome-extension://unit-test/wizard.html?sourceTabId=7' };

test('toolbar opens wizard without executing any capture', async () => {
  const { api, calls } = apiMock();
  await openWizard({ id: 7 }, api);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ['create', { url: 'chrome-extension://unit-test/wizard.html?sourceTabId=7' }]);
});

test('capture requires explicit message from the wizard, then injects main-frame function once', async () => {
  const { api, calls } = apiMock();
  assert.equal(await handleCapture({ type: 'OTHER' }, sender, api), null);
  assert.equal((await handleCapture({ type: 'CAPTURE_DRAFT', sourceTabId: 7 }, { id: 'other' }, api)).code, 'UNAUTHORIZED_SENDER');
  assert.equal((await handleCapture({ type: 'CAPTURE_DRAFT', sourceTabId: null }, sender, api)).code, 'NO_SOURCE_TAB');
  assert.equal(calls.length, 0);
  const result = await handleCapture({ type: 'CAPTURE_DRAFT', sourceTabId: 7 }, sender, api);
  assert.equal(result.prompt, 'manual only');
  assert.equal(calls.filter(c => c[0] === 'execute').length, 1);
  assert.deepEqual(calls[1][1].target, { tabId: 7, frameIds: [0] });
  assert.equal(calls[1][1].func, captureDraft);
});

test('closed tab, lost permission and unsupported source recover without injection or prompt mutation', async () => {
  const unavailable = apiMock();
  unavailable.api.tabs.get = async () => { throw new Error('closed'); };
  assert.equal((await handleCapture({ type: 'CAPTURE_DRAFT', sourceTabId: 7 }, sender, unavailable.api)).code, 'CAPTURE_UNAVAILABLE');
  const unsupported = apiMock();
  unsupported.api.tabs.get = async () => ({ id: 7, url: 'https://example.com' });
  assert.equal((await handleCapture({ type: 'CAPTURE_DRAFT', sourceTabId: 7 }, sender, unsupported.api)).code, 'UNSUPPORTED_SITE');
  assert.equal(unsupported.calls.length, 0);
});

test('manifest grants no persistent host access, background content scripts or remote connection', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url)));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.toSorted(), ['activeTab', 'scripting', 'storage', 'unlimitedStorage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.externally_connectable, undefined);
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'self'/);
});
