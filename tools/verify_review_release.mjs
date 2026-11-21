import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Local checks only. Browser runners are syntax-checked, never launched here.
const root = fileURLToPath(new URL('../', import.meta.url));
const python = process.argv[2];
if (!python) throw new Error('Pass the Python executable as the first argument');
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const sha256 = value => createHash('sha256').update(value).digest('hex');
async function walk(dir) {
  const found = [];
  for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
    const relative = path.posix.join(dir, entry.name);
    found.push(...entry.isDirectory() ? await walk(relative) : [relative]);
  }
  return found.sort();
}
const checks = [];
function run(executable, args, label, log) {
  const result = spawnSync(executable, args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} failed: ${result.error ?? result.stdout + result.stderr}`);
  const output = result.stdout + result.stderr;
  checks.push({ name: label, status: 'pass', exitCode: result.status, ...(log ? { log } : {}) });
  return output;
}
const baseline = await read('reviews/v0.4/baseline.json');
const manifest = await read('extension/manifest.json');
const pkg = await read('package.json');
if (manifest.version !== '0.5.0' || manifest.version !== pkg.version) throw new Error('Build versions differ');
const originalHash = sha256(await readFile(path.join(root, baseline.archive.file)));
if (originalHash !== baseline.archive.sha256) throw new Error('Original v0.4 archive changed');
for (const file of ['extension/data/reference.json', 'extension/core/review.js']) {
  if (sha256(await readFile(path.join(root, file))) !== baseline.files.find(entry => entry.file === file)?.sha256) throw new Error(`Protected reference or ranking implementation changed: ${file}`);
}
checks.push({ name: 'Original archive, source snapshot and ranking implementation preserved', status: 'pass', originalArchiveSha256: originalHash });
const testFiles = (await walk('tests')).filter(file => file.endsWith('.test.mjs'));
const tap = run(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], 'Node regression suite', 'reviews/v0.4/post-fix-node-tests.tap');
await writeFile(path.join(root, 'reviews/v0.4/post-fix-node-tests.tap'), tap);
const counts = Object.fromEntries([...tap.matchAll(/^# (tests|pass|fail|skipped) (\d+)$/gm)].map(match => [match[1], Number(match[2])]));
if (!counts.tests || counts.pass !== counts.tests || counts.fail !== 0) throw new Error('Unexpected Node test totals');
const scripts = [...await walk('extension'), ...await walk('tests'), ...await walk('tools')].filter(file => /\.(?:mjs|js)$/.test(file));
for (const file of scripts) run(process.execPath, ['--check', file], `Syntax: ${file}`);
const imported = run(python, ['tools/import_reference.py', '--check'], 'Source import consistency');
const pyTests = run(python, ['-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py', '-v'], 'Python reference and assessment integrity suite', 'reviews/v0.4/post-fix-reference-tests.txt');
await writeFile(path.join(root, 'reviews/v0.4/post-fix-reference-tests.txt'), imported + '\n' + pyTests);
const pyCount = Number(pyTests.match(/Ran (\d+) tests/)?.[1]);
if (!pyCount) throw new Error('Missing Python test totals');
// Standard-library ZIP reader independently checks CRC, exact file set/bytes,
// and package version. It does not execute extension code or open a browser.
const zipCheck = `import json, pathlib, zipfile\nr=pathlib.Path.cwd()\nz=zipfile.ZipFile(r/'dist/ai-librarian-0.5.0.zip')\nassert z.testzip() is None\nfiles={p.relative_to(r/'extension').as_posix():p for p in (r/'extension').rglob('*') if p.is_file()}\nassert set(z.namelist())==set(files)\nassert all(z.read(n)==p.read_bytes() for n,p in files.items())\nassert json.loads(z.read('manifest.json'))['version']=='0.5.0'\nprint(json.dumps({'files':len(files),'crc':'pass','exactBytes':'pass','manifestVersion':'0.5.0'}))`;
const zip = JSON.parse(run(python, ['-c', zipCheck], 'Release ZIP CRC and exact contents').trim());
const findings = await read('reviews/v0.4/findings.json');
const coverage = [...(await read('reviews/v0.4/interaction-coverage.json')).entries, ...(await read('reviews/v0.4/responsible-ai-coverage.json')).entries];
if (coverage.length !== 167 || new Set(coverage.map(c => c.id)).size !== 167) throw new Error('Coverage is incomplete');
for (const definition of baseline.sourceCriteria) {
  const row = coverage.find(c => c.id === definition.id);
  if (!row || row.label !== definition.label || JSON.stringify(row.locator) !== JSON.stringify(definition.locator)) throw new Error(`Coverage identity mismatch ${definition.id}`);
  if (row.findingIds.some(id => !findings.findings.some(f => f.id === id))) throw new Error('Unknown finding in coverage');
}
checks.push({ name: 'All original criterion definitions accounted for with valid finding links', status: 'pass', count: coverage.length });
const files = await Promise.all((await walk('extension')).map(async file => ({ file, sha256: sha256(await readFile(path.join(root, file))) })));
const validation = {
  reviewedBuild: '0.4.0', repairedBuild: manifest.version, validatedAt: new Date().toISOString(),
  method: 'Automated local logic, content, structural, syntax, data-integrity and package checks; source inspection for unexecuted UI paths.',
  node: counts, python: { tests: pyCount, pass: pyCount, fail: 0 }, syntaxFiles: scripts.length,
  zip: { path: 'dist/ai-librarian-0.5.0.zip', ...zip, sha256: sha256(await readFile(path.join(root, 'dist/ai-librarian-0.5.0.zip'))) },
  findingsImplemented: findings.findings.length, criteriaAccountedFor: coverage.length,
  browser: { status: 'not_executed', reason: 'User-requested connected Chrome access blocks extension pages; no alternate browser or headless execution used.', uiRunner: 'tests/ui-browser.mjs maintained and syntax-checked only' },
  remaining: ['Installed extension operation and capture lifecycle', 'Actual layout, zoom, contrast, keyboard focus, modal validation and screen-reader behavior', 'First-time-user comprehension and task-success observations', 'Human group review, recommendation validity, prompt benefit and learning outcomes'],
  checks, files,
};
await writeFile(path.join(root, 'reviews/v0.4/validation.json'), JSON.stringify(validation, null, 2) + '\n');
process.stdout.write(`Verified ${counts.pass} Node tests, ${pyCount} Python tests, ${scripts.length} script syntax checks, ${zip.files} exact ZIP entries and ${coverage.length} source definitions. No browser executed.\n`);
