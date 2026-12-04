import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const version = '0.13.1';
const required = {
  'extension/manifest.json': JSON.stringify({ manifest_version: 3, version }),
  'extension/data/reference.json': '{"requiredReference":true}',
  'extension/vendor/transformers.min.js': 'bundled-transformers',
  'extension/vendor/ort-wasm-simd-threaded.asyncify.mjs': 'bundled-wasm-loader',
  'extension/vendor/ort-wasm-simd-threaded.asyncify.wasm': 'bundled-wasm-runtime',
  'Install model (Windows).cmd': '@echo classifier',
  'Install writing model (Windows).cmd': '@echo writer',
  'tools/install_models_windows.ps1': 'Write-Output "install models"',
};

async function fixture(t, options = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt wizard windows bundle '));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const files = {
    ...required,
    'package.json': JSON.stringify({ version: options.packageVersion ?? version }),
    'extension/core/review.js': 'export const review = true;',
    'extension/models/example/weights.onnx': 'downloaded-weights',
    'extension/.env.local': 'private-local-configuration',
    'extension/secrets.json': 'private-credentials',
    'extension/state.json': 'private-runtime-state',
    'extension/core/preferences.local.json': 'private-provider-preferences',
    'extension/core/private-settings.json': 'private-settings',
    'extension/personal-config.json': 'private-personal-config',
    'extension/provider.key': 'private-key',
    'extension/.cache/cache.json': 'runtime-cache',
    'extension/__MACOSX/._review.js': 'archive-metadata',
    'extension/core/._review.js': 'finder-metadata',
    'extension/.DS_Store': 'finder-settings',
    '.git/config': 'private-git-metadata',
    'output/personal.txt': 'personal-working-output',
    'private-workbook.xlsx': 'unrelated-workbook',
    'README.md': 'full-development-readme-not-in-this-bundle',
  };
  delete files[options.omit];
  for (const [name, body] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await fs.writeFile(path.join(root, name), body);
  }
  await fs.mkdir(path.join(root, 'tools'), { recursive: true });
  await fs.copyFile(new URL('../tools/package_install.mjs', import.meta.url), path.join(root, 'tools/package_install.mjs'));
  return root;
}

function unzip(buffer) {
  const count = buffer.readUInt16LE(buffer.length - 12);
  let cursor = buffer.readUInt32LE(buffer.length - 6);
  const result = new Map();
  for (let index = 0; index < count; index++) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50);
    const nameSize = buffer.readUInt16LE(cursor + 28);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameSize).toString();
    const offset = buffer.readUInt32LE(cursor + 42);
    assert.equal(buffer.readUInt32LE(offset), 0x04034b50);
    const bodyStart = offset + 30 + buffer.readUInt16LE(offset + 26) + buffer.readUInt16LE(offset + 28);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    result.set(name, inflateRawSync(buffer.subarray(bodyStart, bodyStart + compressedSize)));
    cursor += 46 + nameSize + buffer.readUInt16LE(cursor + 30) + buffer.readUInt16LE(cursor + 32);
  }
  return result;
}

function pack(root) {
  return spawnSync(process.execPath, ['tools/package_install.mjs'], { cwd: root, encoding: 'utf8' });
}

test('Windows ZIP has exactly the extension, standalone installers and readable instructions', async t => {
  const root = await fixture(t);
  const result = pack(root);
  assert.equal(result.status, 0, result.stderr);
  const archivePath = path.join(root, `dist/prompt-wizard-windows-${version}.zip`);
  const bytes = await fs.readFile(archivePath), entries = unzip(bytes);
  assert.deepEqual([...entries.keys()], [...Object.keys(required), 'extension/core/review.js', 'INSTALL.txt'].sort());
  for (const [name, expected] of Object.entries(required)) assert.deepEqual(entries.get(name), Buffer.from(expected), name);
  const instructions = entries.get('INSTALL.txt').toString();
  assert.match(instructions, /Extract this entire ZIP/);
  assert.match(instructions, /Load unpacked/);
  assert.match(instructions, /no Node, Python, API key or administrator installation/);
  assert.match(instructions, /0\.5 GB/);
  assert.match(instructions, /0\.13\.1/);
  assert.equal(pack(root).status, 0);
  assert.deepEqual(await fs.readFile(archivePath), bytes, 'same inputs must produce the same archive');
});

test('missing Windows installer aborts before creating an incomplete ZIP', async t => {
  const root = await fixture(t, { omit: 'tools/install_models_windows.ps1' });
  const result = pack(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Required Windows bundle file is missing or empty: tools\/install_models_windows\.ps1/);
  await assert.rejects(fs.access(path.join(root, 'dist')));
});

test('missing required inference runtime aborts packaging', async t => {
  const root = await fixture(t, { omit: 'extension/vendor/ort-wasm-simd-threaded.asyncify.wasm' });
  const result = pack(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Required Windows bundle file is missing or empty: extension\/vendor/);
  await assert.rejects(fs.access(path.join(root, 'dist')));
});

test('version mismatch does not produce a Windows distribution', async t => {
  const root = await fixture(t, { packageVersion: '0.12.0' });
  const result = pack(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /versions must match/);
  await assert.rejects(fs.access(path.join(root, 'dist')));
});
