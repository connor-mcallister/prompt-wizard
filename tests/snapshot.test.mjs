import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { saveSnapshot, snapshotLabel } from '../tools/save_snapshot.mjs';

const fixedTime = new Date('2026-11-25T18:45:00Z');
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-wizard-snapshot-'));
  t.after(async () => {
    const resolved = path.resolve(root), tempRoot = path.resolve(os.tmpdir());
    assert.equal(path.dirname(resolved), tempRoot);
    assert.ok(path.basename(resolved).startsWith('prompt-wizard-snapshot-'));
    await fs.rm(resolved, { recursive: true, force: true });
  });
  const source = path.join(root, 'Working Draft');
  await fs.mkdir(source);
  async function write(name, body = name) { const file = path.join(source, name); await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, body); }
  await write('package.json', JSON.stringify({ version: '0.13.0' }));
  await write('extension/manifest.json', '{"version":"0.13.0"}');
  await write('extension/data/reference.json', '{"required":true}');
  return { root, source, write };
}

test('snapshot retains runnable source, verifies bytes and excludes local material including worktree Git file', async t => {
  const { root, source, write } = await fixture(t);
  for (const name of ['.git', '.env', '.env.local', '.npmrc', '.ssh/id_rsa', 'credentials.json', 'private.key', '~$workbook.xlsx', 'node_modules/module/index.js', 'output/local.txt', '__MACOSX/._file', '._README.md', '.DS_Store', 'extension/models/model/weights.onnx', 'data/assessments/personal-private.json', 'snapshot-manifest.json', 'SNAPSHOT_INCOMPLETE.txt']) await write(name);
  await write('.env.example', 'EXAMPLE_ONLY=');
  for (const name of ['preferences.local.json', 'extension/core/preferences.local.json', 'extension/state.json', 'personal-config.json', 'private-settings.json']) await write(name, 'fictional-personal-data');
  await write('docs/guide.md', 'Keep this guide.');
  const saved = await saveSnapshot({ source, label: 'Before feedback', now: fixedTime });
  assert.equal(path.relative(path.join(root, 'Saved Drafts'), path.dirname(saved.folder)), '');
  assert.ok(path.basename(saved.folder).endsWith('_Before-feedback'));
  assert.equal(saved.fileCount, 5);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(saved.folder, 'extension/data/reference.json'), 'utf8')), { required: true });
  for (const name of ['.git', '.env', 'node_modules', 'output', '__MACOSX', 'extension/models', 'preferences.local.json', 'extension/core/preferences.local.json', 'extension/state.json', 'personal-config.json', 'private-settings.json']) await assert.rejects(fs.stat(path.join(saved.folder, name)), { code: 'ENOENT' });
  for (const entry of saved.manifest.files) {
    const bytes = await fs.readFile(path.join(saved.folder, entry.path));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256);
  }
  assert.equal(saved.manifest.sourceVersion, '0.13.0');
  assert.equal(saved.manifest.sourceCommit, null);
  assert.equal(await fs.readFile(path.join(source, '.git'), 'utf8'), '.git');
  await assert.rejects(fs.stat(path.join(saved.folder, 'SNAPSHOT_INCOMPLETE.txt')), { code: 'ENOENT' });
  assert.equal(JSON.parse(await fs.readFile(path.join(saved.folder, 'snapshot-manifest.json'), 'utf8')).files.length, 5);
});

test('snapshot refuses an existing destination without overwriting its files', async t => {
  const { source, write } = await fixture(t);
  const saved = await saveSnapshot({ source, label: 'milestone', now: fixedTime });
  await write('extension/manifest.json', 'changed after saving');
  await assert.rejects(saveSnapshot({ source, label: 'milestone', now: fixedTime }), /already exists/);
  assert.equal(await fs.readFile(path.join(saved.folder, 'extension/manifest.json'), 'utf8'), '{"version":"0.13.0"}');
});

test('snapshot rejects path labels and a destination inside source before copying', async t => {
  const { source } = await fixture(t);
  for (const label of ['../outside', '..\\outside', '/outside', 'C:outside', '..', 'CON']) assert.throws(() => snapshotLabel(label));
  await assert.rejects(saveSnapshot({ source, destination: path.join(source, 'copies'), now: fixedTime }), /outside Working Draft/);
  await assert.rejects(fs.stat(path.join(source, 'copies')), { code: 'ENOENT' });
});

async function junction(t, from, to) {
  try { await fs.symlink(from, to, process.platform === 'win32' ? 'junction' : 'dir'); return true; }
  catch (error) { if (['EPERM', 'ENOSYS', 'EACCES'].includes(error.code)) { t.skip('This environment cannot create test links.'); return false; } throw error; }
}

test('snapshot skips linked source folders instead of copying unrelated data', async t => {
  const { root, source } = await fixture(t);
  const external = path.join(root, 'unrelated'); await fs.mkdir(external); await fs.writeFile(path.join(external, 'private.txt'), 'outside source');
  if (!await junction(t, external, path.join(source, 'linked'))) return;
  const saved = await saveSnapshot({ source, now: fixedTime });
  await assert.rejects(fs.stat(path.join(saved.folder, 'linked')), { code: 'ENOENT' });
  assert.ok(saved.manifest.skipped.some(entry => entry.path === 'linked' && /linked/.test(entry.reason)));
});

test('snapshot rejects a destination junction that resolves inside source', async t => {
  const { root, source } = await fixture(t);
  if (!await junction(t, source, path.join(root, 'linked-destination'))) return;
  await assert.rejects(saveSnapshot({ source, destination: path.join(root, 'linked-destination'), now: fixedTime }), /outside Working Draft/);
});

test('snapshot records a linked worktree checkpoint without copying its Git connection', async t => {
  const { root, source, write } = await fixture(t);
  const common = path.join(root, 'repository-metadata'), worktree = path.join(common, 'worktrees', 'working-draft');
  await fs.mkdir(worktree, { recursive: true }); await fs.mkdir(path.join(common, 'refs', 'heads'), { recursive: true });
  const commit = '0123456789abcdef0123456789abcdef01234567';
  await fs.writeFile(path.join(worktree, 'HEAD'), 'ref: refs/heads/working-draft\n');
  await fs.writeFile(path.join(worktree, 'commondir'), '../..\n');
  await fs.writeFile(path.join(common, 'refs', 'heads', 'working-draft'), `${commit}\n`);
  await write('.git', `gitdir: ${worktree}\n`);
  const saved = await saveSnapshot({ source, now: fixedTime });
  assert.equal(saved.manifest.sourceCommit, commit);
  await assert.rejects(fs.stat(path.join(saved.folder, '.git')), { code: 'ENOENT' });
});
