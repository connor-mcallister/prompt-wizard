import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
const powershell = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe');
const installer = fileURLToPath(new URL('../tools/install_models_windows.ps1', import.meta.url));
const runtime = ['transformers.min.js', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm'];
const modelFiles = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];
const weights = Buffer.alloc(4096, 42);
const json = Buffer.from('{"vocab":{"A":1,"a":2},"fixture":true}');
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function fixture(t, respond) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-wizard-installer-'));
  const project = path.join(temp, 'Project with spaces');
  await fs.mkdir(path.join(project, 'extension/vendor'), { recursive: true });
  await fs.writeFile(path.join(project, 'extension/manifest.json'), '{"version":"0.13.1"}');
  for (const file of runtime) await fs.writeFile(path.join(project, 'extension/vendor', file), 'fixture-runtime');
  const requests = [];
  const server = http.createServer((request, response) => {
    const name = request.url.replace(/^\/assets\//, '');
    requests.push(name);
    if (respond?.(name, response)) return;
    const body = name.endsWith('.onnx') ? weights : json;
    response.writeHead(200, { 'Content-Length': body.length });
    response.end(body);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    const resolved = path.resolve(temp);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    assert.ok(path.basename(resolved).startsWith('prompt-wizard-installer-'));
    await fs.rm(resolved, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}/assets`;
  return { project, requests, base, model: name => path.join(project, 'extension/models', name) };
}

function runInstaller(project, base, model = 'classifier') {
  return new Promise((resolve, reject) => {
    const child = spawn(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', installer, '-Model', model, '-ProjectRoot', project, '-SourceBaseUri', base], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    const timeout = setTimeout(() => { child.kill(); reject(new Error(`Installer fixture timed out. ${output}`)); }, 45000);
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.once('exit', code => { clearTimeout(timeout); resolve({ code, output }); });
  });
}

test('Windows installer downloads the classifier with built-in PowerShell and case-sensitive tokenizer JSON', { skip: !windows }, async t => {
  const f = await fixture(t);
  const result = await runInstaller(f.project, f.base);
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(f.requests, modelFiles);
  const root = f.model('all-MiniLM-L6-v2');
  const receipt = JSON.parse(await fs.readFile(path.join(root, '.installation-receipt.json'), 'utf8'));
  assert.equal(receipt.files.length, 4);
  for (const file of receipt.files) {
    const bytes = await fs.readFile(path.join(root, file.path));
    assert.equal(file.sha256, sha256(bytes));
    assert.equal(file.bytes, bytes.length);
    await assert.rejects(fs.access(path.join(root, `${file.path}.partial`)));
  }
  assert.match(result.output, /Load unpacked/);
  assert.match(result.output, /Reload/);
  assert.match(result.output, /fresh Prompt Wizard tab/);
});

test('Windows installer rechecks receipts, repairs altered weights and redownloads unreceipted legacy files', { skip: !windows }, async t => {
  const f = await fixture(t);
  assert.equal((await runInstaller(f.project, f.base)).code, 0);
  f.requests.length = 0;
  const rerun = await runInstaller(f.project, f.base);
  assert.equal(rerun.code, 0, rerun.output);
  assert.deepEqual(f.requests, []);
  const root = f.model('all-MiniLM-L6-v2');
  await fs.writeFile(path.join(root, 'onnx/model_quantized.onnx'), 'not a valid old download');
  const repair = await runInstaller(f.project, f.base);
  assert.equal(repair.code, 0, repair.output);
  assert.deepEqual(f.requests, ['onnx/model_quantized.onnx']);
  assert.deepEqual(await fs.readFile(path.join(root, 'onnx/model_quantized.onnx')), weights);
  await fs.rm(path.join(root, '.installation-receipt.json'));
  f.requests.length = 0;
  const legacy = await runInstaller(f.project, f.base);
  assert.equal(legacy.code, 0, legacy.output);
  assert.deepEqual(f.requests, modelFiles);
});

test('Windows writing installer targets only the writer and includes its generation configuration', { skip: !windows }, async t => {
  const f = await fixture(t);
  const result = await runInstaller(f.project, f.base, 'writing');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(f.requests, ['config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx']);
  assert.deepEqual(await fs.readFile(path.join(f.model('Qwen2.5-0.5B-Instruct'), 'onnx/model_quantized.onnx')), weights);
  await assert.rejects(fs.access(f.model('all-MiniLM-L6-v2')));
  assert.match(result.output, /Suggest better wording/);
});

test('failed Windows downloads keep earlier files intact and never promote partial weights', { skip: !windows }, async t => {
  const f = await fixture(t, (name, response) => {
    if (!name.endsWith('.onnx')) return false;
    response.writeHead(400); response.end('fixture download failure'); return true;
  });
  const root = f.model('all-MiniLM-L6-v2');
  await fs.mkdir(path.join(root, 'onnx'), { recursive: true });
  await fs.writeFile(path.join(root, 'onnx/model_quantized.onnx'), 'previous local file');
  await fs.writeFile(path.join(root, 'onnx/model_quantized.onnx.partial'), 'earlier interrupted transfer');
  const result = await runInstaller(f.project, f.base);
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /Download did not finish/);
  assert.equal(await fs.readFile(path.join(root, 'onnx/model_quantized.onnx'), 'utf8'), 'previous local file');
  await assert.rejects(fs.access(path.join(root, 'onnx/model_quantized.onnx.partial')));
  await assert.rejects(fs.access(path.join(root, '.installation-receipt.json')));
});

test('invalid JSON is rejected before model files are installed', { skip: !windows }, async t => {
  const f = await fixture(t, (name, response) => {
    if (name !== 'config.json') return false;
    response.writeHead(200); response.end('<html>not model configuration</html>'); return true;
  });
  const result = await runInstaller(f.project, f.base);
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /not a valid JSON object/);
  assert.deepEqual(f.requests, ['config.json']);
  const root = f.model('all-MiniLM-L6-v2');
  await assert.rejects(fs.access(path.join(root, 'config.json')));
  await assert.rejects(fs.access(path.join(root, 'config.json.partial')));
});

test('incomplete HTTP responses cannot become installed weights', { skip: !windows }, async t => {
  const f = await fixture(t, (name, response) => {
    if (!name.endsWith('.onnx')) return false;
    response.writeHead(200, { 'Content-Length': 4096 }); response.end('truncated'); return true;
  });
  const result = await runInstaller(f.project, f.base);
  assert.equal(result.code, 1, result.output);
  const root = f.model('all-MiniLM-L6-v2');
  await assert.rejects(fs.access(path.join(root, 'onnx/model_quantized.onnx')));
  await assert.rejects(fs.access(path.join(root, 'onnx/model_quantized.onnx.partial')));
});

test('missing bundled runtime fails before creating model folders or requesting downloads', { skip: !windows }, async t => {
  const f = await fixture(t);
  await fs.rm(path.join(f.project, 'extension/vendor/transformers.min.js'));
  const result = await runInstaller(f.project, f.base);
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /bundled model runtime is missing/);
  assert.deepEqual(f.requests, []);
  await assert.rejects(fs.access(path.join(f.project, 'extension/models')));
});

test('the real Windows double-click launcher handles a path with spaces and returns a useful package error', { skip: !windows }, async t => {
  const f = await fixture(t);
  await fs.rm(path.join(f.project, 'extension'), { recursive: true, force: true });
  await fs.mkdir(path.join(f.project, 'tools'));
  await fs.copyFile(installer, path.join(f.project, 'tools/install_models_windows.ps1'));
  const command = path.join(f.project, 'Install model (Windows).cmd');
  await fs.copyFile(new URL('../Install model (Windows).cmd', import.meta.url), command);
  const result = await new Promise((resolve, reject) => {
    const child = spawn(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/cmd.exe'), ['/d', '/s', '/c', `""${command}""`], { windowsHide: true, windowsVerbatimArguments: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    child.stdin.end('\r\n');
    const timeout = setTimeout(() => { child.kill(); reject(new Error(`Launcher timed out. ${output}`)); }, 15000);
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.once('exit', code => { clearTimeout(timeout); resolve({ code, output }); });
  });
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /extension folder was not found/);
  assert.deepEqual(f.requests, []);
});
