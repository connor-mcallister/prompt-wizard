import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

// A dependency-free ZIP writer; archives ONLY extension files, never user inputs.
const base = fileURLToPath(new URL('../', import.meta.url));
const root = path.join(base, 'extension');
const { version } = JSON.parse(await fs.readFile(path.join(base, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('A numeric semantic package version is required');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.json'), 'utf8'));
if (manifest.version !== version) throw new Error('Package and extension versions must match');
if (version.localeCompare('0.15.0', 'en', { numeric: true }) >= 0) await import('./package_companion.mjs');
const archiveName = `ai-librarian-${version}.zip`;
const files = [];
// Personal settings belong in Chrome/OS storage. Defense in depth if a local
// configuration or credential file is accidentally copied into the source.
const excludedNames = new Set(['.git', '.svn', 'node_modules', 'output', '__pycache__', '.cache',
  '__macosx', '.ds_store', 'thumbs.db', '.npmrc', '.netrc', '.pypirc', '.ssh', '.aws',
  'credentials', 'credentials.json', 'secrets.json', 'state.json', 'private-settings.json', 'personal-config.json']);
function exclude(name, atRoot) {
  const lower = name.toLowerCase();
  return atRoot && lower === 'models' || excludedNames.has(lower)
    || lower.startsWith('._') || lower.startsWith('~$') || lower === '.env' || lower.startsWith('.env.')
    || lower.endsWith('.local.json') || /\.(?:pyc|pem|key|p12|pfx)$/.test(lower);
}
async function walk(dir) {
  for (const item of await fs.readdir(dir, { withFileTypes: true })) {
    // Optional weights are installed separately; share the runnable rules and runtime.
    if (exclude(item.name, dir === root) || item.isSymbolicLink()) continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) await walk(full);
    else files.push(full);
  }
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return (c ^ 0xffffffff) >>> 0;
}
await walk(root);
const blocks = [], entries = [];
let offset = 0;
for (const file of files.sort()) {
  const name = Buffer.from(path.relative(root, file).replaceAll('\\', '/'));
  const body = await fs.readFile(file), compressed = deflateRawSync(body), crc = crc32(body);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
  local.writeUInt16LE(0x21, 12); // DOS date: 1980-01-01; deterministic archive.
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(name.length, 26);
  blocks.push(local, name, compressed);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(8, 10);
  central.writeUInt16LE(0x21, 14);
  central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(body.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
  entries.push(central, name); offset += local.length + name.length + compressed.length;
}
const directory = Buffer.concat(entries), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
await fs.mkdir(path.join(base, 'dist'), { recursive: true });
await fs.writeFile(path.join(base, 'dist', archiveName), Buffer.concat([...blocks, directory, end]));
process.stdout.write(`Packaged ${files.length} extension files in dist/${archiveName}\n`);
