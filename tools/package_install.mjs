import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

// A minimal Windows distribution: extension + model installers + readable steps.
// Model weights and the rest of the working project are deliberately not copied.
const base = fileURLToPath(new URL('../', import.meta.url));
const extension = path.join(base, 'extension');
const { version } = JSON.parse(await fs.readFile(path.join(base, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('A numeric semantic package version is required');
const manifest = JSON.parse(await fs.readFile(path.join(extension, 'manifest.json'), 'utf8'));
if (manifest.version !== version) throw new Error('Package and extension versions must match');
if (version.localeCompare('0.15.0', 'en', { numeric: true }) >= 0) await import('./package_companion.mjs');

const installerFiles = [
  'Install model (Windows).cmd',
  'Install writing model (Windows).cmd',
  'tools/install_models_windows.ps1',
];
const runtimeFiles = [
  'extension/vendor/transformers.min.js',
  'extension/vendor/ort-wasm-simd-threaded.asyncify.mjs',
  'extension/vendor/ort-wasm-simd-threaded.asyncify.wasm',
];
for (const name of [...installerFiles, ...runtimeFiles, 'extension/data/reference.json']) {
  let stat;
  try { stat = await fs.lstat(path.join(base, name)); } catch {}
  if (!stat?.isFile() || stat.isSymbolicLink() || !stat.size) throw new Error(`Required Windows bundle file is missing or empty: ${name}`);
}

const excludedNames = new Set([
  '.git', '.svn', 'node_modules', 'output', '__pycache__', '.cache', '.pytest_cache',
  '__macosx', '.ds_store', 'thumbs.db', '.npmrc', '.netrc', '.pypirc', '.ssh', '.aws',
  'credentials', 'credentials.json', 'secrets.json',
  'state.json', 'private-settings.json', 'personal-config.json',
]);
function exclude(name, atExtensionRoot) {
  const lower = name.toLowerCase();
  return (atExtensionRoot && lower === 'models') || excludedNames.has(lower)
    || lower.startsWith('._') || lower.startsWith('~$') || lower === '.env' || lower.startsWith('.env.')
    || lower.endsWith('.local.json')
    || /\.(?:pyc|pem|key|p12|pfx)$/.test(lower);
}

const entries = [];
async function collect(dir, relative = 'extension') {
  for (const item of await fs.readdir(dir, { withFileTypes: true })) {
    if (exclude(item.name, dir === extension) || item.isSymbolicLink()) continue;
    const full = path.join(dir, item.name), name = `${relative}/${item.name}`;
    if (item.isDirectory()) await collect(full, name);
    else if (item.isFile()) entries.push({ name, body: await fs.readFile(full) });
  }
}
await collect(extension);
const includedExtensionFiles = new Set(entries.map(entry => entry.name));
for (const name of [...runtimeFiles, 'extension/data/reference.json', 'extension/manifest.json']) {
  if (!includedExtensionFiles.has(name)) throw new Error(`Required Windows bundle file was excluded or linked: ${name}`);
}
for (const name of installerFiles) entries.push({ name, body: await fs.readFile(path.join(base, name)) });
entries.push({ name: 'INSTALL.txt', body: Buffer.from(`PROMPT WIZARD ${version} - WINDOWS\r\n\r\n`
  + 'Extract this entire ZIP into a folder you will keep. Do not run the installers inside the ZIP.\r\n\r\n'
  + 'START USING THE EXTENSION\r\n'
  + '1. Open Chrome and enter chrome://extensions in its address bar.\r\n'
  + '2. Turn on Developer mode. Choose Load unpacked.\r\n'
  + '3. Select the extension folder inside this extracted download.\r\n'
  + `4. Open AI Librarian / Prompt Wizard and check PROTOTYPE ${version}.\r\n`
  + 'The ordinary review works without installing any models. Keep the extracted folder: Chrome reads its files.\r\n\r\n'
  + 'Choose Beginner and Quick tour, or Try an example to practice.\r\n'
  + 'Drafts and previews are temporary. Copy work you want to keep before closing or reloading.\r\n'
  + 'To update: replace the files Chrome loads if needed, click Reload on the extension card, and open a fresh wizard tab.\r\n\r\n'
  + 'BRING IN AN UNSENT DRAFT\r\n'
  + 'Capture supports ChatGPT and Gemini only. Type a draft without sending it, then open Librarian from that tab.\r\n'
  + 'Use Chrome\'s toolbar or an enabled Librarian site reminder, then choose Capture draft in the wizard.\r\n'
  + 'Opening Librarian alone does not read the draft. If Capture is unavailable, copy and paste instead.\r\n\r\n'
  + 'CONTINUE IN A BROWSER CHAT\r\n'
  + 'Build a revised prompt, then choose Open in an AI chat beside the preview.\r\n'
  + 'Choose a service, then Copy & open. Sign in if needed, start New chat if it resumes an old one, and paste there.\r\n'
  + 'You review and send on that site. No API key or companion is needed for this route.\r\n\r\n'
  + 'OPTIONAL QUIET SITE REMINDER\r\n'
  + 'Open Optional tools, then More tools and references if needed, Review preferences, and Site reminder.\r\n'
  + 'Enable asks Chrome for optional access to the seven chat sites. It starts off and reads no draft text.\r\n'
  + 'The small Librarian button opens the wizard only. Its x hides it for that page until reload.\r\n'
  + 'Turn off in the same settings removes its buttons and optional site access. No API companion is needed.\r\n\r\n'
  + "OPTIONAL LOCAL AI HELPERS - SET UP INSIDE CHROME\r\n"
  + "On the plugin home page, choose Set up local AI helpers (runs on this computer).\r\n"
  + "Download Understand the task (about 23 MB) or the separate optional writer (about 0.5 GB).\r\n"
  + "Allow access to the model download sites if Chrome asks. Keep the wizard tab open until setup finishes.\r\n"
  + "You can close the setup dialog and continue basic review while downloading. No reload is needed afterward.\r\n"
  + "Browser setup needs no Node, Python, API key or administrator installation, and no terminal server.\r\n"
  + "The one-time downloads come from Hugging Face; prompts are not sent. Afterward models run locally.\r\n"
  + "\r\nOPTIONAL PERSONAL API CONNECTION\r\n"
  + "Choose Connect AI service on the home page, then Setup instructions.\r\n"
  + "Download/extract the companion, run its installer and supply this extension's ID.\r\n"
  + "Choose Add a connection. In the companion window select OpenAI, Google Gemini or Hicap, enter the exact model ID and your own key.\r\n"
  + "Windows uses its built-in .NET compiler. No terminal server needs to stay open.\r\n"
  + "Keys go in the operating system credential store; no key is included in this bundle.\r\n"
  + "API help uses your paid account only after Preview request and Send this request.\r\n"
  + "\r\n"
  + "ALTERNATIVE FILE INSTALLERS\r\n"
  + "Install model (Windows).cmd downloads task-model files into this folder.\r\n"
  + "Install writing model (Windows).cmd downloads writing-model files into this folder.\r\n"
  + "These alternatives also need no Node or Python. Reload the extension after a file-based installation.\r\n"
  + "\r\n"
  + 'Read model suggestions before using them. Real model quality and speed are still being evaluated.\r\n') });
entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) { c ^= b; for (let bit = 0; bit < 8; bit++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return (c ^ 0xffffffff) >>> 0;
}

// Fixed timestamps and ordered names make the archive repeatable for the same inputs.
const blocks = [], directoryEntries = [];
let offset = 0;
for (const { name: entryName, body } of entries) {
  const name = Buffer.from(entryName), compressed = deflateRawSync(body), crc = crc32(body);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
  local.writeUInt16LE(0x21, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(body.length, 22); local.writeUInt16LE(name.length, 26);
  blocks.push(local, name, compressed);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(0x21, 14);
  central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(body.length, 24);
  central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
  directoryEntries.push(central, name); offset += local.length + name.length + compressed.length;
}
const directory = Buffer.concat(directoryEntries), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
const archiveName = `prompt-wizard-windows-${version}.zip`;
const dist = path.join(base, 'dist'), temporary = path.join(dist, `.${archiveName}.${process.pid}.tmp`);
await fs.mkdir(dist, { recursive: true });
try {
  await fs.writeFile(temporary, Buffer.concat([...blocks, directory, end]), { flag: 'wx' });
  await fs.rename(temporary, path.join(dist, archiveName));
} finally {
  await fs.unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
}
process.stdout.write(`Packaged ${entries.length} files in dist/${archiveName}; optional models are installed separately.\n`);
