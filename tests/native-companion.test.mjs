import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const compiler = process.platform === 'win32' ? path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe') : null;

test('Windows companion builds with the OS compiler and runs pure protocol/security self-tests', { skip: !compiler }, async t => {
  try { await fs.access(compiler); } catch { t.skip('Windows .NET Framework compiler not available'); return; }
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-wizard-companion-test-'));
  try {
    const binary = path.join(output, 'PromptWizardCompanion.exe');
    const build = spawnSync(compiler, ['/nologo', '/codepage:65001', '/target:exe', `/out:${binary}`, '/reference:System.Web.Extensions.dll', '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', path.join(root, 'companion/windows/PromptWizardCompanion.cs')], { encoding: 'utf8', windowsHide: true });
    assert.equal(build.status, 0, build.stdout + build.stderr);
    const run = spawnSync(binary, ['--self-test'], { encoding: 'utf8', windowsHide: true });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const checks = Number(run.stdout.match(/PASS (\d+) native companion checks/)?.[1]);
    assert.ok(checks >= 80, `Expected protocol and provider fixtures, received ${checks}`);
    t.diagnostic(run.stdout.trim());
    assert.equal(run.stderr, '');
    // No native registration/OS key APIs are reached on the self-test path.
    assert.deepEqual((await fs.readdir(output)).sort(), ['PromptWizardCompanion.exe']);
    const denied = spawnSync(binary, ['chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/'], { encoding: 'utf8', windowsHide: true });
    assert.equal(denied.status, 1, 'Missing installed allowlist must fail closed before framing or credential access');
    assert.equal(denied.stdout, ''); assert.equal(denied.stderr, '');
  } finally { await fs.rm(output, { recursive: true, force: true }); }
});

test('native hosts have fixed provider destinations, bounded requests and separate OS key storage', async () => {
  const windows = await fs.readFile(path.join(root, 'companion/windows/PromptWizardCompanion.cs'), 'utf8');
  const mac = await fs.readFile(path.join(root, 'companion/mac/PromptWizardCompanion.swift'), 'utf8');
  for (const source of [windows, mac]) {
    assert.match(source, /https:\/\/api\.openai\.com\/v1\/responses/);
    assert.match(source, /https:\/\/api\.hicap\.ai\/v1\/chat\/completions/);
    assert.match(source, /https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\//);
    assert.match(source, /196608/); assert.match(source, /262144/);
    assert.match(source, /max_output_tokens/); assert.match(source, /max_tokens/);
    assert.match(source, /x-goog-api-key/); assert.match(source, /systemInstruction/);
    assert.match(source, /responseMimeType/); assert.match(source, /modelVersion/);
    assert.match(source, /Google Gemini/); assert.match(source, /thoughtSignature/);
    assert.match(source, /recent/); assert.match(source, /used\+\+|used \+= 1/);
    assert.doesNotMatch(source, /HttpListener|Process\.Start|URLSession\.shared|print\(key|Console\.WriteLine\(key/);
  }
  assert.match(windows, /AllowAutoRedirect = false/);
  assert.match(windows, /Mutex\(false/); assert.match(windows, /stream\.Flush\(true\)/);
  assert.match(windows, /CredWriteW/); assert.match(windows, /UseSystemPasswordChar = true/);
  assert.ok(windows.indexOf('state.usage.used++;') < windows.indexOf('RemoteText result = Send('));
  assert.match(mac, /completionHandler\(nil\)/); assert.match(mac, /LOCK_EX \| LOCK_NB/);
  assert.match(mac, /SecItemAdd/); assert.match(mac, /NSSecureTextField/);
  assert.ok(mac.indexOf('state.usage.used += 1;') < mac.indexOf('var result = try send('));
});

test('Gemini formatting keeps authentication out of URLs and rejects provider changes on an existing key', async () => {
  const windows = await fs.readFile(path.join(root, 'companion/windows/PromptWizardCompanion.cs'), 'utf8');
  const mac = await fs.readFile(path.join(root, 'companion/mac/PromptWizardCompanion.swift'), 'utf8');
  assert.match(windows, /request\.Headers\[plan\.header\] = plan\.prefix \+ key/);
  assert.match(mac, /request\.setValue\(plan\.prefix \+ key, forHTTPHeaderField: plan\.header\)/);
  for (const source of [windows, mac]) {
    assert.doesNotMatch(source, /generativelanguage[^\r\n]*\?key=/);
    assert.match(source, /BLOCK_REASON_UNSPECIFIED/);
    assert.match(source, /STOP/);
    assert.match(source, /validProviderModel|IsProviderModelValid/);
    assert.match(source, /models\/|models\//);
  }
  assert.match(windows, /if \(existing != null\) provider\.Enabled = false/);
  assert.match(mac, /provider\.isEnabled = previous == nil/);
});

test('Windows installer binds one explicit extension identity and leaves credentials out of the installer', async () => {
  const source = await fs.readFile(path.join(root, 'tools/install_api_companion_windows.ps1'), 'utf8');
  assert.match(source, /\^\[a-p\]\{32\}\$/);
  assert.match(source, /HKCU:\\Software\\Google\\Chrome\\NativeMessagingHosts\\org\.promptwizard\.companion/);
  assert.match(source, /allowed_origins = @\("chrome-extension:\/\/\$ExtensionId\/"\)/);
  assert.match(source, /--self-test/); assert.match(source, /--forget-all/);
  assert.doesNotMatch(source, /CredRead|OPENAI_API_KEY|HICAP_API_KEY|Read-Host/);
});
