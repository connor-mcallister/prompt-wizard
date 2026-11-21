/**
 * Optional real-DOM adapter checks against local HTML fixtures at intercepted
 * synthetic origins. These are NOT tests of live ChatGPT or Gemini products.
 * Run with Playwright available: node tests/capture-browser.mjs
 * CODEX_NODE_MODULES may point to a bundled package directory when needed.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { captureDraft } from '../extension/capture.js';

const moduleSpecifier = process.env.CODEX_NODE_MODULES
  ? pathToFileURL(join(process.env.CODEX_NODE_MODULES, 'playwright', 'index.mjs')).href
  : 'playwright';
const { chromium } = await import(moduleSpecifier);
const browser = await chromium.launch({
  channel: process.env.PW_BROWSER_CHANNEL || 'chrome', headless: true
});
try {
  const page = await browser.newPage();
  for (const [site, file, product, expected] of [
    ['https://chatgpt.com/', 'chatgpt.html', 'ChatGPT', 'Find the bug in this function.'],
    ['https://gemini.google.com/app', 'gemini.html', 'Gemini', 'Explain the structure of this function.']
  ]) {
    const html = await readFile(new URL(`./fixtures/${file}`, import.meta.url), 'utf8');
    await page.route(site, route => route.fulfill({ status: 200, contentType: 'text/html', body: html }));
    await page.goto(site);
    const result = await page.evaluate(captureDraft);
    assert.equal(result.ok, true);
    assert.equal(result.product, product);
    assert.ok(result.prompt.startsWith(expected));
    assert.ok(!result.prompt.includes('HISTORY'));
    assert.equal(result.modelLabel, null);
    // The adapter may read once but must never install watchers/listeners.
    const priorResult = result.prompt;
    await page.locator('[contenteditable="true"][role="textbox"]').last().fill('Changed after capture');
    assert.notEqual((await page.evaluate(captureDraft)).prompt, priorResult);
    assert.equal(result.prompt, priorResult);
    await page.evaluate(() => {
      const node = document.querySelector('[contenteditable="true"][role="textbox"]:not([hidden])');
      node.after(node.cloneNode(true));
    });
    assert.equal((await page.evaluate(captureDraft)).code, 'AMBIGUOUS_COMPOSER');
    console.log(`PASS ${product}: real DOM fixture capture, isolated draft, immutable snapshot, ambiguity recovery`);
    await page.unroute(site);
  }
} finally { await browser.close(); }
