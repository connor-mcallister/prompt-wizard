import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

async function fixture(t, manifestVersion = '0.13.0') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-wizard-package-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const files = {
    'package.json': JSON.stringify({ version: '0.13.0' }),
    'extension/manifest.json': JSON.stringify({ manifest_version: 3, version: manifestVersion }),
    'extension/data/reference.json': '{"neededAtRuntime":true}',
    'extension/core/main.js': 'export const ready = true;',
    'extension/vendor/runtime.wasm': 'bundled-runtime',
    'extension/models/example/weights.onnx': 'optional-model-download',
    'extension/.DS_Store': 'finder-metadata',
    'extension/core/._main.js': 'resource-metadata',
    'extension/__MACOSX/ignored': 'zip-metadata',
    'extension/.env': 'fictional-key-must-not-share',
    'extension/core/.env.local': 'fictional-key-must-not-share',
    'extension/core/preferences.local.json': '{"provider":"hicap","apiKey":"fictional-private"}',
    'extension/core/private-settings.json': '{"private":"fictional"}',
    'extension/core/credentials.json': '{"apiKey":"fictional-private"}',
    'extension/core/state.json': '{"local":"fictional"}',
    'extension/provider.key': 'fictional-private',
    'extension/personal-config.json': '{"personal":"fictional"}',
  };
  for (const [name, content] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await fs.writeFile(path.join(root, name), content);
  }
  await fs.mkdir(path.join(root, 'tools'));
  await fs.copyFile(new URL('../tools/package.mjs', import.meta.url), path.join(root, 'tools/package.mjs'));
  return root;
}

function namesInZip(buffer) {
  let cursor = buffer.readUInt32LE(buffer.length - 6);
  const names = [];
  const count = buffer.readUInt16LE(buffer.length - 12);
  for (let i = 0; i < count; i++) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50);
    const size = buffer.readUInt16LE(cursor + 28);
    names.push(buffer.subarray(cursor + 46, cursor + 46 + size).toString());
    cursor += 46 + size + buffer.readUInt16LE(cursor + 30) + buffer.readUInt16LE(cursor + 32);
  }
  return names.sort();
}

test('release keeps required data and runtime but excludes personal settings, keys, weights and Mac metadata', async t => {
  const root = await fixture(t);
  const result = spawnSync(process.execPath, ['tools/package.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const archive = await fs.readFile(path.join(root, 'dist/ai-librarian-0.13.0.zip'));
  assert.deepEqual(namesInZip(archive), ['core/main.js', 'data/reference.json', 'manifest.json', 'vendor/runtime.wasm']);
});

test('a mismatched package and extension version stops packaging', async t => {
  const root = await fixture(t, '0.12.0');
  const result = spawnSync(process.execPath, ['tools/package.mjs'], { cwd: root, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /versions must match/);
  await assert.rejects(fs.access(path.join(root, 'dist/ai-librarian-0.13.0.zip')));
});
