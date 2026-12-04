import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { inflateRawSync } from 'node:zlib';

const version = '0.15.0';
const sourceFiles = {
  windows: ['Install API companion (Windows).cmd', 'Remove API companion (Windows).cmd', 'tools/install_api_companion_windows.ps1', 'companion/windows/PromptWizardCompanion.cs'],
  macos: ['Install API companion (Mac).command', 'Remove API companion (Mac).command', 'companion/mac/PromptWizardCompanion.swift'],
};

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-wizard-companion-package-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const expected = new Map();
  for (const [index, name] of Object.values(sourceFiles).flat().entries()) {
    const content = Buffer.from(`Source fixture ${index}: café\r\nKeep these exact bytes.\n`, 'utf8');
    expected.set(name, content);
    await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await fs.writeFile(path.join(root, name), content);
  }
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ version }));
  await fs.copyFile(new URL('../tools/package_companion.mjs', import.meta.url), path.join(root, 'tools/package_companion.mjs'));
  for (const name of ['.env', 'companion/windows/.env', 'companion/windows/provider.key', 'companion/windows/state.json', 'companion/mac/saved-prompt.txt', 'tools/private-settings.json', 'unrelated-notes.txt']) {
    await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await fs.writeFile(path.join(root, name), `DO NOT PACKAGE: ${name}`);
  }
  return { root, expected };
}

function run(root) { return spawnSync(process.execPath, ['tools/package_companion.mjs'], { cwd: root, encoding: 'utf8', windowsHide: true }); }
function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return (value ^ 0xffffffff) >>> 0;
}
function readZip(buffer) {
  assert.equal(buffer.readUInt32LE(buffer.length - 22), 0x06054b50);
  assert.equal(buffer.readUInt16LE(buffer.length - 2), 0);
  const count = buffer.readUInt16LE(buffer.length - 12);
  let cursor = buffer.readUInt32LE(buffer.length - 6);
  const entries = new Map();
  for (let index = 0; index < count; index++) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50);
    assert.equal(buffer.readUInt16LE(cursor + 10), 8);
    assert.ok(buffer.readUInt16LE(cursor + 8) & 0x800, 'ZIP filenames must use UTF-8');
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    const offset = buffer.readUInt32LE(cursor + 42);
    assert.equal(buffer.readUInt32LE(offset), 0x04034b50);
    const localNameLength = buffer.readUInt16LE(offset + 26), localExtraLength = buffer.readUInt16LE(offset + 28);
    assert.equal(buffer.subarray(offset + 30, offset + 30 + localNameLength).toString('utf8'), name);
    const bodyStart = offset + 30 + localNameLength + localExtraLength;
    const content = inflateRawSync(buffer.subarray(bodyStart, bodyStart + buffer.readUInt32LE(cursor + 20)));
    assert.equal(content.length, buffer.readUInt32LE(cursor + 24));
    assert.equal(crc32(content), buffer.readUInt32LE(cursor + 16), `CRC check: ${name}`);
    assert.equal(crc32(content), buffer.readUInt32LE(offset + 14));
    assert.equal(buffer.readUInt16LE(cursor + 4) >>> 8, 3, 'UNIX creator required for executable permissions');
    assert.equal(entries.has(name), false, 'No duplicate ZIP paths');
    entries.set(name, { content, mode: buffer.readUInt32LE(cursor + 38) >>> 16 });
    cursor += 46 + nameLength + buffer.readUInt16LE(cursor + 30) + buffer.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, buffer.length - 22);
  return entries;
}

test('companion archives contain only explicit source/install/remove files, preserving bytes and CRCs', async t => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  const { root, expected } = await fixture(t);
  const result = run(root); assert.equal(result.status, 0, result.stderr);
  for (const [platform, files] of Object.entries(sourceFiles)) {
    const archive = await fs.readFile(path.join(root, `dist/prompt-wizard-companion-${platform}-${version}.zip`));
    const installedArchive = await fs.readFile(path.join(root, `extension/install/prompt-wizard-companion-${platform}.zip`));
    assert.deepEqual(installedArchive, archive, 'In-plugin download must match standalone archive');
    const entries = readZip(archive);
    assert.deepEqual([...entries.keys()].sort(), [...files, 'START.txt'].sort());
    for (const file of files) assert.deepEqual(entries.get(file).content, expected.get(file), file);
    assert.match(entries.get('START.txt').content.toString('utf8'), /No API key is included/);
  }
});

test('companion packages are byte-for-byte deterministic and preserve Mac command executable bits', async t => {
  const { root } = await fixture(t);
  assert.equal(run(root).status, 0);
  const before = new Map();
  for (const platform of Object.keys(sourceFiles)) before.set(platform, await fs.readFile(path.join(root, `dist/prompt-wizard-companion-${platform}-${version}.zip`)));
  assert.equal(run(root).status, 0);
  for (const platform of Object.keys(sourceFiles)) {
    const after = await fs.readFile(path.join(root, `dist/prompt-wizard-companion-${platform}-${version}.zip`));
    assert.deepEqual(after, before.get(platform));
    for (const [name, entry] of readZip(after)) assert.equal(entry.mode, name.endsWith('.command') ? 0o100755 : 0o100644, name);
  }
});

for (const [platform, files] of Object.entries(sourceFiles)) {
  test(`missing ${platform} companion source stops its archive from being produced`, async t => {
    const { root } = await fixture(t);
    await fs.unlink(path.join(root, files.at(-1)));
    const result = run(root); assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ENOENT|Missing companion source/);
    await assert.rejects(fs.access(path.join(root, `dist/prompt-wizard-companion-${platform}-${version}.zip`)));
    await assert.rejects(fs.access(path.join(root, `extension/install/prompt-wizard-companion-${platform}.zip`)));
  });
}
