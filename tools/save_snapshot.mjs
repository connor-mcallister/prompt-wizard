import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const ignoredNames = new Set([
  '.git', '.svn', 'node_modules', 'output', '__pycache__', '.pytest_cache',
  '.cache', '.venv', 'venv', '__macosx', '.ds_store', 'thumbs.db', '.aws', '.ssh',
  '.npmrc', '.pypirc', '.netrc', 'credentials', 'credentials.json', 'secrets.json',
  'state.json', 'private-settings.json', 'personal-config.json',
]);

export function snapshotLabel(value = 'manual-save') {
  const input = String(value).normalize('NFKC').trim();
  if (!input || /[\\/:]/.test(input) || input.includes('..')) {
    throw new Error('Use a short label, not a file path, such as before-feedback.');
  }
  const label = input.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  if (!label || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(label)) {
    throw new Error('Choose a different snapshot label.');
  }
  return label;
}

function isWithin(parent, child) {
  const relative = path.relative(parent, child);
  return !relative || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

// Resolve existing ancestors as well, so a junction cannot point the destination into the source.
async function realDestination(file) {
  try { return await fs.realpath(file); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const parent = path.dirname(file);
    if (parent === file) throw error;
    return path.join(await realDestination(parent), path.basename(file));
  }
}

function skipReason(relative, name) {
  const rel = relative.replaceAll('\\', '/').toLowerCase();
  const lower = name.toLowerCase();
  if (ignoredNames.has(lower) || lower.startsWith('._') || lower.startsWith('~$') || lower.endsWith('.pyc')) return 'local or temporary file';
  if ((lower === '.env' || lower.startsWith('.env.')) && lower !== '.env.example') return 'local configuration';
  if (lower.endsWith('.local.json')) return 'local configuration';
  if (/\.(?:pem|key|p12|pfx)$/.test(lower)) return 'credential file';
  if (rel === 'extension/models') return 'downloaded model files';
  if (rel === 'data/assessments/artifacts' || /^data\/assessments\/[^/]+-private\.json$/.test(rel)) return 'local assessment material';
  if (rel === 'snapshot-manifest.json' || rel === 'snapshot_incomplete.txt') return 'previous snapshot metadata';
  return null;
}

async function readCommit(source) {
  try {
    const gitEntry = path.join(source, '.git');
    const info = await fs.stat(gitEntry);
    const gitDir = info.isDirectory() ? gitEntry : path.resolve(source, (await fs.readFile(gitEntry, 'utf8')).match(/^gitdir:\s*(.+)\s*$/m)?.[1]?.trim() ?? '.missing-git');
    const head = (await fs.readFile(path.join(gitDir, 'HEAD'), 'utf8')).trim();
    if (/^[a-f0-9]{40,64}$/i.test(head)) return head;
    const ref = head.match(/^ref: (refs\/[a-zA-Z0-9_./-]+)$/)?.[1];
    if (!ref || ref.includes('..')) return null;
    let common = gitDir;
    try { common = path.resolve(gitDir, (await fs.readFile(path.join(gitDir, 'commondir'), 'utf8')).trim()); } catch {}
    try {
      const sha = (await fs.readFile(path.join(common, ref), 'utf8')).trim();
      if (/^[a-f0-9]{40,64}$/i.test(sha)) return sha;
    } catch {}
    const packed = await fs.readFile(path.join(common, 'packed-refs'), 'utf8');
    return packed.split(/\r?\n/).find(line => line.endsWith(` ${ref}`))?.split(' ')[0] ?? null;
  } catch { return null; }
}

function dateStamp(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('A valid snapshot date is required.');
  const pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

/** Creates a disconnected, verified source copy. It never commits, uploads or copies model downloads. */
export async function saveSnapshot({ source = projectRoot, destination, label = 'manual-save', now = new Date() } = {}) {
  const sourceRoot = await fs.realpath(path.resolve(source));
  if (!(await fs.stat(sourceRoot)).isDirectory()) throw new Error('The working project folder was not found.');
  const safeLabel = snapshotLabel(label);
  const saveRoot = await realDestination(path.resolve(destination ?? path.join(sourceRoot, '..', 'Saved Drafts')));
  if (isWithin(sourceRoot, saveRoot)) throw new Error('Saved copies must go outside Working Draft, so they cannot copy themselves.');
  const folderName = `${dateStamp(now)}_${safeLabel}`;
  const target = path.join(saveRoot, folderName);
  if (!isWithin(saveRoot, target)) throw new Error('The snapshot must stay inside the saved drafts folder.');
  await fs.mkdir(saveRoot, { recursive: true });
  try { await fs.mkdir(target); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('That saved draft already exists. Choose a different label or wait a second; nothing was overwritten.');
    throw error;
  }
  const incomplete = path.join(target, 'SNAPSHOT_INCOMPLETE.txt');
  await fs.writeFile(incomplete, 'This copy is not complete yet. Use only snapshots containing snapshot-manifest.json and no incomplete notice.\n', { flag: 'wx' });
  const files = [], skipped = [];
  async function copy(dir, relative = '') {
    const entries = (await fs.readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      const from = path.join(sourceRoot, rel), to = path.join(target, rel);
      const reason = skipReason(rel, entry.name);
      if (reason) { skipped.push({ path: rel, reason }); continue; }
      if (entry.isSymbolicLink()) { skipped.push({ path: rel, reason: 'linked file or folder' }); continue; }
      if (entry.isDirectory()) { await fs.mkdir(to); await copy(from, rel); }
      else if (entry.isFile()) {
        const bytes = await fs.readFile(from);
        await fs.writeFile(to, bytes, { flag: 'wx' });
        const sha256 = hash(bytes);
        if (hash(await fs.readFile(to)) !== sha256) throw new Error(`Copy verification failed for ${rel}. The folder is marked incomplete.`);
        files.push({ path: rel, bytes: bytes.length, sha256 });
      } else skipped.push({ path: rel, reason: 'unsupported file type' });
    }
  }
  await copy(sourceRoot);
  let version = null;
  try { version = JSON.parse(await fs.readFile(path.join(sourceRoot, 'package.json'), 'utf8')).version ?? null; } catch {}
  const manifest = {
    formatVersion: 1, label: safeLabel, createdAt: now.toISOString(), sourceVersion: version,
    sourceCommit: await readCommit(sourceRoot), sourceHadPossibleUncommittedChanges: true,
    note: 'A copy of files on disk; the commit identifies the starting checkpoint, not a guarantee of a clean Git state. Model downloads and Git metadata are excluded.',
    files, skipped,
  };
  await fs.writeFile(path.join(target, 'snapshot-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  await fs.unlink(incomplete);
  return { folder: target, fileCount: files.length, manifest };
}

async function main(args) {
  const options = {};
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') {
      console.log('Save a dated source copy: npm run save:draft -- --label before-feedback\nOptional: --destination "a saved-drafts folder"\nCopies stay local. Git metadata, local credentials and downloaded models are excluded.');
      return;
    }
    if (!['--label', '--destination'].includes(arg) || !args[index + 1] || args[index + 1].startsWith('--')) throw new Error('Use --label followed by a name, or --destination followed by a folder.');
    options[arg === '--label' ? 'label' : 'destination'] = args[++index];
  }
  const saved = await saveSnapshot(options);
  console.log(`Saved ${saved.fileCount} verified files to:\n${saved.folder}\nContinue editing Working Draft. This saved copy has no Git connection; model files can be installed separately.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(`Could not save draft: ${error.message}`); process.exitCode = 1; });
}
