/** Fictional local-source layout and keyboard review in an isolated Chrome browser.
 * Use Playwright or set CODEX_NODE_MODULES to its containing node_modules directory.
 * Run twice: once normally and once with PW_OVERSIGHT_LONG_MODEL=1.
 * All browser requests outside the fixture origin are blocked.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../extension', import.meta.url));
const origin = 'https://wizard-oversight.invalid';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const moduleSpecifier = process.env.CODEX_NODE_MODULES
  ? pathToFileURL(join(process.env.CODEX_NODE_MODULES, 'playwright', 'index.mjs')).href : 'playwright';
const { chromium } = await import(moduleSpecifier);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-networking'] });
const draft = 'Summarize these fictional meeting notes in three bullet points for the school garden group. Notes: The garden opened in March. The group will add two rain barrels in June.';
let passed = 0;

async function check(name, fn) {
  await fn();
  console.log(`PASS ${name}`);
  passed++;
}
function byId(page, id) { return page.locator(`#${id}`); }
async function focusIs(page, id) { await page.waitForFunction(id => document.activeElement?.id === id, id); }
async function keyboardClick(page, id) {
  await byId(page, id).focus();
  await page.keyboard.press('Enter');
}
async function reflows(page, selector) {
  const sizes = await page.locator(selector).evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { client: node.clientWidth, scroll: node.scrollWidth, left: rect.left,
      right: rect.right, viewport: innerWidth };
  });
  assert.ok(sizes.scroll <= sizes.client + 1 && sizes.left >= -1 && sizes.right <= sizes.viewport + 1,
    `${selector} fits viewport: ${JSON.stringify(sizes)}`);
}
async function dialogWithEscape(page, opener, dialog, initial) {
  await keyboardClick(page, opener);
  await byId(page, dialog).waitFor({ state: 'visible' });
  await focusIs(page, initial);
  await reflows(page, `#${dialog}`);
  if (dialog === 'handoff-dialog') {
    await page.keyboard.press('Shift+Tab');
    await focusIs(page, 'handoff-close');
    await page.keyboard.press('Tab');
    await focusIs(page, initial);
    await page.keyboard.press('ArrowDown');
    assert.equal(await byId(page, initial).inputValue(), 'chatgpt');
  }
  await page.keyboard.press('Tab');
  assert.equal(await byId(page, dialog).evaluate(node => node.contains(document.activeElement)), true, dialog);
  await page.keyboard.press('Escape');
  await byId(page, dialog).waitFor({ state: 'hidden' });
  await focusIs(page, opener);
}

try {
  for (const width of [320, 430]) {
    const context = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const blocked = [], pageErrors = [];
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) { blocked.push(url.origin); return route.abort('blockedbyclient'); }
      const target = resolve(root, `.${decodeURIComponent(url.pathname)}`);
      if (!target.startsWith(root + sep) || !Object.hasOwn(types, extname(target))) return route.abort('blockedbyclient');
      return route.fulfill({ contentType: types[extname(target)], body: await readFile(target) });
    });
    await context.addInitScript(longModel => {
      const values = { promptWizardTutorialV1: { schemaVersion: 1, dismissed: true, completed: false } };
      const event = () => ({ callbacks: new Set(), addListener(fn) { this.callbacks.add(fn); },
        removeListener(fn) { this.callbacks.delete(fn); } });
      const connection = { id: '11111111-1111-1111-1111-111111111111', provider: 'hicap',
        label: 'Fictional Hicap connection', model: longModel ? 'f'.repeat(120) : 'fictional-model' };
      const usage = { used: 0, limit: 20, day: '2026-12-02' };
      window.fixtureActions = [];
      const chrome = window.chrome ??= {};
      chrome.runtime = { id: 'fictional-extension', async sendMessage() { return { ok: false }; },
        connect() { throw new Error('Autofill should not be started in this fixture'); },
        connectNative() {
          const onMessage = event(), onDisconnect = event();
          let disconnected = false;
          return { onMessage, onDisconnect, disconnect() { disconnected = true; },
            postMessage(data) {
              window.fixtureActions.push(data.action);
              const body = data.action === 'status' ? { connections: [connection], usage, policyVersion: '1' } : {
                provider: 'hicap', model: connection.model, usage: { ...usage, used: 1 },
                text: JSON.stringify({ interpretation: 'You want a short summary of meeting notes.',
                  questions: [{ question: 'Who will read it?', why: 'This can affect phrasing.' }], suggestions: [], revisedPrompt: '' }),
              };
              setTimeout(() => {
                if (!disconnected) onMessage.callbacks.forEach(fn => fn({ version: 1, id: data.id, ok: true, data: body }));
              }, data.action === 'review' ? 250 : 0);
            } };
        } };
      chrome.storage = { onChanged: event(), local: { async get(key) { return { [key]: values[key] }; },
        async set(update) { Object.assign(values, update); } } };
      chrome.permissions = { onAdded: event(), onRemoved: event(), async request(value) { return Boolean(value.permissions); },
        async contains(value) { return Boolean(value.permissions); }, async remove() { return true; } };
    }, process.env.PW_OVERSIGHT_LONG_MODEL === '1');
    try {
      const page = await context.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(`${origin}/wizard.html`);
      await page.waitForFunction(() => document.querySelector('#task-group').options.length > 1);
      await check(`${width}px home reflow, real Tab order and focus outline`, async () => {
        await reflows(page, 'html');
        const expected = ['home-link', 'quick-tour', 'optional-tools-button', 'reset', 'guidance-level', 'api-open', 'model-setup-open'];
        for (const id of expected) {
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(() => document.activeElement.id), id);
          const outline = await byId(page, id).evaluate(node => {
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            const visible = node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
            return [node.matches(':focus-visible'), style.outlineStyle, style.outlineWidth, visible];
          });
          assert.deepEqual(outline, [true, 'solid', '2px', true], `Focus is visible on ${id}`);
        }
        assert.equal(await byId(page, 'guidance-level').evaluate(node => node.labels[0].htmlFor), 'guidance-level');
        assert.equal(await byId(page, 'prompt').evaluate(node => node.labels[0].htmlFor), 'prompt');
      });
      await check(`${width}px tour keyboard entry, in-dialog Tab, reflow and Escape return`, () =>
        dialogWithEscape(page, 'quick-tour', 'tour-dialog', 'tour-title'));
      await check(`${width}px local setup keyboard entry, in-dialog Tab, reflow and Escape return`, () =>
        dialogWithEscape(page, 'model-setup-open', 'model-setup-dialog', 'model-setup-title'));
      await byId(page, 'prompt').fill(draft);
      await keyboardClick(page, 'review');
      await byId(page, 'review-area').waitFor({ state: 'visible' });
      await keyboardClick(page, 'generate-revision');
      await byId(page, 'revision-preview').waitFor({ state: 'visible' });
      await reflows(page, 'html');
      await check(`${width}px preview label and handoff keyboard entry, in-dialog Tab, reflow and Escape return`, async () => {
        assert.equal(await byId(page, 'revised-prompt').evaluate(node => node.labels[0].htmlFor), 'revised-prompt');
        await dialogWithEscape(page, 'handoff-open', 'handoff-dialog', 'handoff-service');
      });
      await check(`${width}px mock API approval and result-card keyboard focus, reflow, Back and Escape`, async () => {
        await keyboardClick(page, 'api-open');
        await focusIs(page, 'api-title');
        await reflows(page, '#api-dialog');
        await keyboardClick(page, 'api-check');
        await focusIs(page, 'api-preview');
        await reflows(page, '#api-dialog');
        await keyboardClick(page, 'api-preview');
        await focusIs(page, 'api-share-title');
        assert.deepEqual(await page.evaluate(() => window.fixtureActions), ['status']);
        await reflows(page, '#api-dialog');
        await keyboardClick(page, 'api-send');
        await focusIs(page, 'api-stop');
        await page.waitForFunction(() => document.activeElement?.textContent === 'How the AI understood your request');
        await keyboardClick(page, 'api-next');
        await page.waitForFunction(() => document.activeElement?.textContent === 'Who will read it?');
        await page.keyboard.press('Tab');
        await focusIs(page, 'api-point-answer');
        assert.equal(await byId(page, 'api-point-answer').evaluate(node => node.labels[0].htmlFor), 'api-point-answer');
        await reflows(page, '#api-dialog');
        await keyboardClick(page, 'api-result-back');
        await focusIs(page, 'api-preview');
        await page.keyboard.press('Escape');
        await focusIs(page, 'api-open');
        assert.deepEqual(await page.evaluate(() => window.fixtureActions), ['status', 'review']);
      });
      await check(`${width}px fixture recorded zero page errors and attempted external requests`, () => {
        assert.deepEqual(pageErrors, []);
        assert.deepEqual(blocked, []);
      });
    } finally { await context.close(); }
  }
  console.log(`Completed ${passed} isolated Chrome accessibility checks.`);
} finally { await browser.close(); }
