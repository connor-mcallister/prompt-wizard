import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const files = {
  windows: ['Install API companion (Windows).cmd', 'Remove API companion (Windows).cmd', 'tools/install_api_companion_windows.ps1', 'companion/windows/PromptWizardCompanion.cs'],
  macos: ['Install API companion (Mac).command', 'Remove API companion (Mac).command', 'companion/mac/PromptWizardCompanion.swift'],
};
function crc32(bytes) {
  let result = 0xffffffff;
  for (const byte of bytes) { result ^= byte; for (let bit = 0; bit < 8; bit++) result = (result >>> 1) ^ (0xedb88320 & -(result & 1)); }
  return (result ^ 0xffffffff) >>> 0;
}
function zip(entries) {
  const blocks = [], directory = []; let offset = 0;
  for (const { name: nameText, body } of entries) {
    const name = Buffer.from(nameText), packed = deflateRawSync(body), crc = crc32(body);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(8, 8); local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(name.length, 26);
    blocks.push(local, name, packed);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(0x314, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(body.length, 24); central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE((nameText.endsWith('.command') || nameText.endsWith('.sh') ? 0o100755 : 0o100644) << 16 >>> 0, 38); central.writeUInt32LE(offset, 42);
    directory.push(central, name); offset += local.length + name.length + packed.length;
  }
  const index = Buffer.concat(directory), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...blocks, index, end]);
}
await fs.mkdir(path.join(root, 'extension/install'), { recursive: true });
await fs.mkdir(path.join(root, 'dist'), { recursive: true });
for (const [platform, names] of Object.entries(files)) {
  const entries = [];
  for (const name of names) {
    const location = path.join(root, name), info = await fs.lstat(location);
    if (!info.isFile() || info.isSymbolicLink() || !info.size) throw new Error(`Missing companion source: ${name}`);
    entries.push({ name, body: await fs.readFile(location) });
  }
  entries.push({ name: 'START.txt', body: Buffer.from(`PROMPT WIZARD ${version} - OPTIONAL PERSONAL-KEY COMPANION\n\nExtract all files together. Run Install API companion (${platform === 'windows' ? 'Windows).cmd' : 'Mac).command'}.\nPaste the extension ID shown in Prompt Wizard > Connect AI service > Where is my key kept?\nThen return to Prompt Wizard and choose Add a connection. Select OpenAI (ChatGPT models), Google Gemini or Hicap; enter an exact model ID from that service and enter your API key only in the companion window. Your connection stays on this computer and is not part of shared project files.\nNo API key is included in this download. Setup makes no paid test request.\n\nWindows uses its built-in .NET Framework compiler. Mac needs Apple Command Line Tools for the one-time build. Mac source has not been compiled or installed on the Windows validation machine.\n\nThe companion stores keys in the operating system credential store and sends authorized requests directly to OpenAI, Google Gemini or Hicap. The extension never receives the key. Provider data policies apply.\n20 attempted requests per UTC day by default is an accidental-use safeguard, not a dollar cap. Keep your provider spending controls enabled.\n\nThis prototype is unsigned. Inspect the included source before installation if desired. Basic review, opening browser chats and the optional site reminder do not need this companion. Install it only for personal-key AI assistance inside the wizard.\n`) });
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const bytes = zip(entries);
  await fs.writeFile(path.join(root, `extension/install/prompt-wizard-companion-${platform}.zip`), bytes);
  await fs.writeFile(path.join(root, `dist/prompt-wizard-companion-${platform}-${version}.zip`), bytes);
  process.stdout.write(`${platform}: ${entries.length} companion files packaged, no credentials or runtime state.\n`);
}
