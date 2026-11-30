import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { CHAT_DESTINATIONS } from '../extension/core/browser-handoff.js';

const manifest = JSON.parse(await fs.readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));

test('model storage is declared at installation while download hosts and companion access stay optional', () => {
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage', 'unlimitedStorage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_permissions, ['nativeMessaging']);
  assert.deepEqual(manifest.optional_host_permissions, ['https://huggingface.co/*', 'https://*.hf.co/*',
    ...CHAT_DESTINATIONS.map(site => `${new URL(site.url).origin}/*`)]);
  assert.equal(manifest.content_scripts, undefined, 'Reminder injection is dynamic after opt-in, not an always-on site script');
});

test('the download allowance does not authorize remote scripts or a localhost service', () => {
  const directives = Object.fromEntries(manifest.content_security_policy.extension_pages.split(';').map(part => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]));
  assert.deepEqual(directives['script-src'], ["'self'", "'wasm-unsafe-eval'"]);
  assert.deepEqual(directives['connect-src'], ["'self'", 'https://huggingface.co', 'https://*.hf.co']);
  assert.deepEqual(directives['object-src'], ["'none'"]);
});
