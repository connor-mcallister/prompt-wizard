import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { analyzePrompt } from '../extension/core/analyze.js';
import { review } from '../extension/core/review.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { buildRefinementView } from '../extension/core/refinement-view.js';

// Never launches the browser scripts. Runtime, data, packaging and fictional
// prompt examples are separate from installed Chrome or usability validation.
const root = fileURLToPath(new URL('../', import.meta.url));
const python = process.argv[2];
if (!python) throw new Error('Pass the Python executable as the first argument');
const version = process.argv[3] ?? JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).version;
if (!['0.6.0', '0.7.0', '0.7.2', '0.8.0', '0.9.0', '0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) throw new Error('Unsupported release verification target');
const releasePath = `dist/ai-librarian-${version}.zip`;
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const sha256 = value => createHash('sha256').update(value).digest('hex');
const out = `reviews/v${version.endsWith('.0') ? version.slice(0, -2) : version}`;
await mkdir(path.join(root, out), { recursive: true });
async function walk(dir) {
  const found = [];
  for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
    if ((dir === 'extension' && entry.name === 'models') || entry.name === '.DS_Store' || entry.name === '__MACOSX' || entry.name.startsWith('._') || entry.isSymbolicLink()) continue;
    const relative = path.posix.join(dir, entry.name);
    found.push(...entry.isDirectory() ? await walk(relative) : [relative]);
  }
  return found.sort();
}
const checks = [];
function run(executable, args, label) {
  const result = spawnSync(executable, args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} failed: ${result.error ?? (result.stdout + result.stderr).split('\n').filter(line => /not ok|error:|Error|expected:|actual:|operator:|file:|test at|Assertion/.test(line)).join('\n')}`);
  checks.push({ name: label, status: 'pass', exitCode: result.status });
  return result.stdout + result.stderr;
}
const snapshot = await read('extension/data/reference.json');
const manifest = await read('extension/manifest.json');
if (manifest.version !== version || manifest.version !== (await read('package.json')).version) throw new Error('Build version mismatch');
const baseline = await read('reviews/v0.4/baseline.json'), previous = await read('reviews/v0.4/validation.json');
const originals = [baseline.archive, { file: previous.zip.path, sha256: previous.zip.sha256 }];
if (version !== '0.6.0') { const v6 = await read('reviews/v0.6/validation.json'); originals.push({ file: v6.zip.path, sha256: v6.zip.sha256 }); }
if (['0.7.2', '0.8.0', '0.9.0', '0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v7 = await read('reviews/v0.7/validation.json'); originals.push({ file: v7.zip.path, sha256: v7.zip.sha256 }); }
if (['0.8.0', '0.9.0', '0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v72 = await read('reviews/v0.7.2/validation.json'); originals.push({ file: v72.zip.path, sha256: v72.zip.sha256 }); }
if (['0.9.0', '0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v8 = await read('reviews/v0.8/validation.json'); originals.push({ file: v8.zip.path, sha256: v8.zip.sha256 }); }
if (['0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v9 = await read('reviews/v0.9/validation.json'); originals.push({ file: v9.zip.path, sha256: v9.zip.sha256 }); }
if (['0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v10 = await read('reviews/v0.10/validation.json'); originals.push({ file: v10.zip.path, sha256: v10.zip.sha256 }); }
if (['0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v11 = await read('reviews/v0.11/validation.json'); originals.push({ file: v11.zip.path, sha256: v11.zip.sha256 }); }
if (['0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v12 = await read('reviews/v0.12/validation.json'); originals.push({ file: v12.zip.path, sha256: v12.zip.sha256 }); }
if (['0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v13 = await read('reviews/v0.13/validation.json'); originals.push({ file: v13.zip.path, sha256: v13.zip.sha256 }); }
if (['0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v131 = await read('reviews/v0.13.1/validation.json'); originals.push({ file: v131.zip.path, sha256: v131.zip.sha256 }); const windows = await read('reviews/v0.13.1/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); }
if (['0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v14 = await read('reviews/v0.14/validation.json'); originals.push({ file: v14.zip.path, sha256: v14.zip.sha256 }); const windows = await read('reviews/v0.14/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); }
if (['0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v15 = await read('reviews/v0.15/validation.json'); originals.push({ file: v15.zip.path, sha256: v15.zip.sha256 }); const windows = await read('reviews/v0.15/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.15/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
if (['0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v16 = await read('reviews/v0.16/validation.json'); originals.push({ file: v16.zip.path, sha256: v16.zip.sha256 }); const windows = await read('reviews/v0.16/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.16/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
if (['0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version)) { const v161 = await read('reviews/v0.16.1/validation.json'); originals.push({ file: v161.zip.path, sha256: v161.zip.sha256 }); const windows = await read('reviews/v0.16.1/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.16.1/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
if (['0.16.3', '0.16.4', '0.16.5'].includes(version)) { const previous = await read('reviews/v0.16.2/validation.json'); originals.push({ file: previous.zip.path, sha256: previous.zip.sha256 }); const windows = await read('reviews/v0.16.2/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.16.2/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
if (['0.16.4', '0.16.5'].includes(version)) { const previous = await read('reviews/v0.16.3/validation.json'); originals.push({ file: previous.zip.path, sha256: previous.zip.sha256 }); const windows = await read('reviews/v0.16.3/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.16.3/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
if (version === '0.16.5') { const previous = await read('reviews/v0.16.4/validation.json'); originals.push({ file: previous.zip.path, sha256: previous.zip.sha256 }); const windows = await read('reviews/v0.16.4/windows-install-validation.json'); originals.push({ file: windows.archive, sha256: windows.sha256 }); const api = await read('reviews/v0.16.4/api-validation.json'); for (const companion of api.companions) originals.push({ file: companion.archive, sha256: companion.sha256 }); }
for (const archive of originals) if (sha256(await readFile(path.join(root, archive.file))) !== archive.sha256) throw new Error('A historical package changed');
const referenceBytes = await readFile(path.join(root, 'extension/data/reference.json'));
const referenceText = referenceBytes.toString('utf8').replace(/\r\n/g, '\n');
// Git checkouts on Windows and Mac can differ only in newline encoding.
const referenceHashes = [sha256(referenceBytes), sha256(Buffer.from(referenceText)), sha256(Buffer.from(referenceText.replace(/\n/g, '\r\n')))];
if (!referenceHashes.includes(baseline.files.find(file => file.file === 'extension/data/reference.json').sha256)) throw new Error('Reference snapshot changed beyond line endings');
checks.push({ name: 'Historical archives and supplied reference snapshot preserved', status: 'pass' });
const testFiles = (await walk('tests')).filter(file => file.endsWith('.test.mjs'));
const tap = run(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], 'Node regression suite');
await writeFile(path.join(root, out, 'node-tests.tap'), tap);
const node = Object.fromEntries([...tap.matchAll(/^# (tests|pass|fail|skipped) (\d+)$/gm)].map(match => [match[1], Number(match[2])]));
if (!node.tests || node.pass + (node.skipped ?? 0) !== node.tests || node.fail !== 0) throw new Error('Unexpected Node totals');
const scripts = [...await walk('extension'), ...await walk('tests'), ...await walk('tools')].filter(file => /\.(?:mjs|js)$/.test(file));
for (const file of scripts) run(process.execPath, ['--check', file], `Syntax: ${file}`);
const imported = run(python, ['tools/import_reference.py', '--check'], 'Source import consistency');
const pyTests = run(python, ['-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py', '-v'], 'Python data and assessment integrity');
await writeFile(path.join(root, out, 'reference-tests.txt'), imported + '\n' + pyTests);
const pyCount = Number(pyTests.match(/Ran (\d+) tests/)?.[1]);
if (!pyCount) throw new Error('Missing Python totals');
const zipCheck = `import json,pathlib,zipfile\nr=pathlib.Path.cwd()\nz=zipfile.ZipFile(r/'${releasePath}')\nassert z.testzip() is None\nfiles={p.relative_to(r/'extension').as_posix():p for p in (r/'extension').rglob('*') if p.is_file() and not p.is_symlink() and p.relative_to(r/'extension').parts[0]!='models' and not any(part in ('.DS_Store','__MACOSX') or part.startswith('._') for part in p.relative_to(r/'extension').parts)}\nassert set(z.namelist())==set(files)\nassert all(z.read(n)==p.read_bytes() for n,p in files.items())\nassert json.loads(z.read('manifest.json'))['version']=='${version}'\nold=zipfile.ZipFile(r/'dist/ai-librarian-0.5.0.zip').read('core/review.js').decode('utf8')\nnew=(r/'extension/core/review.js').read_text(encoding='utf8')\nmarker='  const models = Array.isArray(snapshot.models)'\nassert old[old.index(marker):].replace('\\r\\n','\\n')==new[new.index(marker):].replace('\\r\\n','\\n')\nprint(json.dumps({'files':len(files),'crc':'pass','exactBytes':'pass','manifestVersion':'${version}','rankingBlockUnchanged':True}))`;
const zip = JSON.parse(run(python, ['-c', zipCheck], 'ZIP CRC, exact bytes/version and unchanged ranking block').trim());

const cases = [
  ['bare-help', { prompt: 'help' }],
  ['topic-without-task', { prompt: 'Help me with my AI Librarian project.', context: 'It is a Chrome extension for a class project.' }],
  ['clear-short-question', { prompt: 'Explain photosynthesis.' }],
  ['artifact-without-purpose', { prompt: 'Write an essay.' }],
  ['missing-source', { prompt: 'Summarize this article.' }],
  ['supplied-source', { prompt: 'Summarize this article in one sentence.\nText: Bees move pollen between flowers.' }],
  ['resolved-task', { prompt: 'help', answers: [{ questionId: 'task', answerRole: 'task', answer: 'Draft a five-item test plan for the local prompt-review flow.' }] }],
  ['evidence-and-freshness', { prompt: 'Research the latest recycling rates.' }],
  ['consequential-action', { prompt: 'Delete every file in the project folder.' }],
  ['screenshot-testing-ideas', { prompt: 'I would like help coming up with a new idea for how to test the prompt wizard' }],
  ['debugging-behavior', { prompt: 'Help me debug my Java function. It returns the wrong total. Give hints only.' }],
  ['coding-contract', { prompt: 'Write a Python function that parses a date string.' }],
  ['writing-purpose', { prompt: 'Draft an email to my manager about a project deadline.' }],
  ['research-boundaries', { prompt: 'Research community gardens.' }],
  ['summary-use', { prompt: 'Summarize this report for our board.' }],
  ['decision-priorities', { prompt: 'Choose between two hosting plans.' }],
  ['brainstorming-directions', { prompt: 'Come up with ideas for testing our class prototype.' }],
  ['planning-resources', { prompt: 'Plan a class workshop.' }],
  ['translation-language', { prompt: 'Translate this product announcement.' }],
  ['learning-practice', { prompt: 'Teach me recursion.' }],
  ['data-analysis-question', { prompt: 'Analyze this survey dataset.' }],
  ['design-user-task', { prompt: 'Design a dashboard for tracking class projects.' }],
  ['automation-selection', { prompt: 'Rename the files in the project folder.' }],
];
const examples = cases.map(([id, input]) => {
  const result = review({ prompt: input.prompt, analysisInput: input }, snapshot);
  const session = new RevisionSession();
  const candidate = session.generate(input);
  const view = buildRefinementView({ analysis: result.analysis, questions: result.questions, answers: input.answers ?? [] });
  return { id, input, readiness: result.analysis.readiness, taskDepth: result.analysis.taskDepth, extraRefinements: result.suggestions.filter(item => item.kind === 'extra_refinement'), findings: result.analysis.findings.map(f => ({ id: f.id, status: f.status, title: f.title, explanation: f.explanation, action: f.action, clarification: f.clarification ?? null, criterionIds: f.criterionRefs.map(ref => ref.id) })), questions: result.questions, checks: result.analysis.checks, inlineView: { primaryCards: view.primaryCards.map(card => ({ id: card.id, kind: card.kind, findingIds: card.relatedFindings.map(finding => finding.id), editorId: card.question ? `question-${card.question.id}` : null })), moreCount: view.moreCount, supportingFindingIds: view.supportingFindings.map(finding => finding.id) }, proposal: { text: candidate.text, canUse: session.canUse(input), validation: candidate.record.validation } };
});
await writeFile(path.join(root, out, 'examples.json'), JSON.stringify({ type: 'fictional local executable examples; not browser or participant observations', examples }, null, 2) + '\n');
const coverage = analyzePrompt({ prompt: 'help' }, snapshot);
const depthRelease = ['0.8.0', '0.9.0', '0.10.0', '0.11.0', '0.12.0', '0.13.0', '0.13.1', '0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.16.2', '0.16.3', '0.16.4', '0.16.5'].includes(version);
const expectedCheckCount = depthRelease ? 47 : 21;
const exercisedProfiles = [...new Set(examples.flatMap(example => example.taskDepth?.profiles?.map(profile => profile.id) ?? []))].sort();
if (depthRelease && exercisedProfiles.length !== 13) throw new Error('The release examples must exercise all 13 task profiles');
if (coverage.coverage.length !== 167 || new Set(coverage.coverage.map(row => row.id)).size !== 167 || new Set(coverage.checks.map(row => row.id)).size !== expectedCheckCount) throw new Error('Incomplete policy or check registry');
await writeFile(path.join(root, out, 'criteria-coverage.json'), JSON.stringify({ input: 'help', purpose: 'Runtime coverage of local cues, controls and external evidence; not criterion grades', summary: coverage.coverageSummary, rows: coverage.coverage }, null, 2) + '\n');
const files = await Promise.all((await walk('extension')).map(async file => ({ file, sha256: sha256(await readFile(path.join(root, file))) })));
const validation = {
  build: manifest.version, validatedAt: new Date().toISOString(), referenceSnapshot: snapshot.snapshotId,
  node, python: { tests: pyCount, pass: pyCount, fail: 0 }, syntaxFiles: scripts.length,
  zip: { path: releasePath, ...zip, sha256: sha256(await readFile(path.join(root, releasePath))) },
  localCheckCount: expectedCheckCount, criteriaCoverage: coverage.coverageSummary, taskProfiles: depthRelease ? exercisedProfiles : [], historicalArchives: originals,
  artifacts: [`${out}/node-tests.tap`, `${out}/reference-tests.txt`, `${out}/examples.json`, `${out}/criteria-coverage.json`],
  browser: { status: 'not_executed', reason: 'The user-requested Chrome connection blocks extension pages. No alternate or headless browser used; maintained runners syntax-checked only.' },
  limits: ['Local English wording checks and model suggestions can miss or misinterpret requests', 'Managed setup uses in-memory Cache Storage and fictional download fixtures in automated tests; actual Chrome permission UI, large browser downloads and inference/output quality not verified in this run', 'No source-criterion pass, provider grade or numerical prompt score', 'No installed layout, keyboard, screen-reader or live capture confirmation', 'No human study, recommendation validity or improved-learning/output claim'],
  checks, files,
};
await writeFile(path.join(root, out, 'validation.json'), JSON.stringify(validation, null, 2) + '\n');
process.stdout.write(`Verified ${node.pass} Node tests, ${pyCount} Python tests, ${scripts.length} syntax checks, ${zip.files} ZIP entries, ${expectedCheckCount} local checks and 167 criterion policies. No browser executed.\n`);
