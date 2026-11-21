import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'reviews', 'v0.4');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const zip = await readFile(path.join(root, 'dist/ai-librarian-0.4.0.zip'));
// Read the immutable archive produced by this project's ZIP writer, never the
// current checkout: fixes may already be in progress during the review.
const archived = new Map();
let offset = 0;
while (zip.readUInt32LE(offset) === 0x04034b50) {
  const method = zip.readUInt16LE(offset + 8), size = zip.readUInt32LE(offset + 18);
  const nameLength = zip.readUInt16LE(offset + 26), extraLength = zip.readUInt16LE(offset + 28);
  const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
  const start = offset + 30 + nameLength + extraLength;
  const compressed = zip.subarray(start, start + size);
  if (![0, 8].includes(method)) throw new Error('Unexpected archive compression method');
  archived.set(name, method === 8 ? inflateRawSync(compressed) : compressed);
  offset = start + size;
}
const manifest = JSON.parse(archived.get('manifest.json'));
if (manifest.version !== '0.4.0') throw new Error('The review requires the original 0.4.0 archive');
const files = [...archived].map(([file, bytes]) => ({ file: `extension/${file}`, sha256: hash(bytes) }));
const snapshot = JSON.parse(archived.get('data/reference.json'));
await mkdir(output, { recursive: true });
await writeFile(path.join(output, 'baseline.json'), JSON.stringify({
  build: '0.4.0', reviewedOn: '2026-11-15', referenceSnapshot: snapshot.snapshotId,
  archive: { file: 'dist/ai-librarian-0.4.0.zip', sha256: hash(zip) }, files,
  method: 'AI-assisted expert inspection of source, rendered-content models and executable local logic. No installed-browser walkthrough or participant study.',
  primaryRubrics: ['Horvitz (12 adapted principles)', 'HAX (18 adapted guidelines)', 'Nielsen (10 adapted heuristics)'],
  sourceCriteria: snapshot.criteria.map(c => ({ id: c.id, sourceId: c.sourceId, label: c.label, description: c.description, check: c.check, canonicalKeys: c.canonicalKeys ?? [], targetLevel: c.targetLevel, locator: c.locator })),
}, null, 2) + '\n', 'utf8');
process.stdout.write(`Recorded original 0.4.0 baseline: ${files.length} extension files and ${snapshot.criteria.length} source definitions.\n`);
