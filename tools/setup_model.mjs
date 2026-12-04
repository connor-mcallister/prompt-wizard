#!/usr/bin/env node
/**
 * One-time setup for the optional local task classifier. Run on a computer with internet access:
 *   npm run setup:model
 * It installs the Transformers.js runtime into a temporary folder, copies the few files the extension
 * needs into extension/vendor/, and downloads the small BERT-family embedding model into
 * extension/models/. After this the extension works offline. Nothing is added to package.json.
 * Model: sentence-transformers/all-MiniLM-L6-v2 (ONNX export by Xenova), Apache-2.0 license.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const extension = join(root, 'extension');
const vendor = join(extension, 'vendor');
const MODEL = 'all-MiniLM-L6-v2';
const modelDir = join(extension, 'models', MODEL);
const RUNTIME_VERSION = '4.3.2';
const HF = `https://huggingface.co/Xenova/${MODEL}/resolve/main`;
const FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];

const WRITING = process.argv.includes('--writing');
const mb = bytes => `${(bytes / 1048576).toFixed(1)} MB`;

async function download(file, dir = modelDir, base = HF) {
  const target = join(dir, file);
  mkdirSync(dirname(target), { recursive: true });
  if (existsSync(target) && statSync(target).size > 0) { console.log(`  already have ${file}`); return; }
  const response = await fetch(`${base}/${file}`);
  if (!response.ok) throw new Error(`Could not download ${file} (HTTP ${response.status}). Check your internet connection and try again.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(target, bytes);
  console.log(`  downloaded ${file} (${mb(bytes.length)})`);
}

const runtimeNames = ['transformers.min.js', 'ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.asyncify.mjs'];
const haveRuntime = runtimeNames.every(name => existsSync(join(vendor, name)));
if (haveRuntime) console.log('1/3 Runtime files already in extension/vendor/ (skipping npm install).');
else console.log('1/3 Installing the Transformers.js runtime into a temporary folder…');
if (!haveRuntime) {
const temp = mkdtempSync(join(tmpdir(), 'ai-librarian-runtime-'));
try {
  writeFileSync(join(temp, 'package.json'), '{"name":"runtime-fetch","private":true}');
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', `@huggingface/transformers@${RUNTIME_VERSION}`, '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: temp, stdio: 'inherit', shell: process.platform === 'win32' });
  console.log('2/3 Copying runtime files into extension/vendor/…');
  mkdirSync(vendor, { recursive: true });
  const dist = join(temp, 'node_modules', '@huggingface', 'transformers', 'dist');
  const ort = join(temp, 'node_modules', 'onnxruntime-web', 'dist');
  const copies = [
    [join(dist, 'transformers.min.js'), 'transformers.min.js'],
    [join(ort, 'ort-wasm-simd-threaded.asyncify.wasm'), 'ort-wasm-simd-threaded.asyncify.wasm'],
    [join(ort, 'ort-wasm-simd-threaded.asyncify.mjs'), 'ort-wasm-simd-threaded.asyncify.mjs'],
  ];
  for (const [from, name] of copies) {
    if (!existsSync(from)) throw new Error(`Expected runtime file is missing: ${name}. The runtime package layout may have changed.`);
    cpSync(from, join(vendor, name)); console.log(`  ${name} (${mb(statSync(from).size)})`);
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
}

console.log(`3/3 Downloading the ${MODEL} model files into extension/models/…`);
for (const file of FILES) await download(file);

if (WRITING) {
  console.log('Downloading the optional writing model (about 0.5 GB)…');
  const wdir = join(extension, 'models', 'Qwen2.5-0.5B-Instruct');
  const wbase = 'https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/main';
  for (const file of ['config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx']) await download(file, wdir, wbase);
}

console.log('\nDone. In chrome://extensions click Reload on AI Librarian · Prompt Wizard, open a fresh wizard tab,');
console.log('tick "Also suggest the task with the local model", and press Review.');
