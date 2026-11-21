/** Isolated headless Chrome checks of our own UI and fictional drafts only.
 * No installed browser session, authenticated site, or live capture is used.
 * CODEX_NODE_MODULES can point to the bundled Playwright package directory.
 * Updated for 0.12.0 guidance levels, practice categories and current conflict guidance.
 * This runner has not been executed for 0.12.0: current agent browser access is restricted to connected Chrome,
 * whose URL policy blocks installed extension pages. Run only when an isolated
 * browser test is explicitly appropriate; historical reports are not new passes.
 * Its current executable scope is the v0.12 smoke scenarios below, including the
 * maintained optional-tools composition smoke cases. The retained
 * v0.10 scenario function is not invoked and needs adaptation before reuse.
 */
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(workspace, 'extension');
const output = join(workspace, 'output', 'verification');
await mkdir(output, { recursive: true });
const report = { buildVersion: '0.12.0', scope: 'v0.12 guidance, examples, current-conflict and optional-tools composition smoke scenarios only; retained legacy cases not executed', testedAt: new Date().toISOString(), environment: 'Isolated headless system Chrome; synthetic origin fulfilled from local source files and mocked extension API. No live networking, websites or existing browser sessions.', checks: [], pageErrors: [] };
const contentTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const base = 'https://prompt-wizard.test';
async function localFiles(context) {
  await context.route('**/*', async route => {
    if (!route.request().url().startsWith(base + '/')) return route.abort('blockedbyclient');
    try {
      const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
      const target = resolve(root, `.${pathname === '/' ? '/wizard.html' : pathname}`);
      if (!target.startsWith(root + sep)) return route.fulfill({ status: 403, body: 'Forbidden' });
      const body = await readFile(target);
      return route.fulfill({ status: 200, contentType: contentTypes[extname(target)] ?? 'application/octet-stream', body });
    } catch { return route.fulfill({ status: 404, body: 'Not found' }); }
  });
}
const specifier = process.env.CODEX_NODE_MODULES
  ? pathToFileURL(join(process.env.CODEX_NODE_MODULES, 'playwright', 'index.mjs')).href : 'playwright';
const { chromium } = await import(specifier);
const browser = await chromium.launch({ channel: process.env.PW_BROWSER_CHANNEL || 'chrome', headless: true });
const KEY = 'aiLibrarianPresetsV1';
const draft = 'Find the bug in this function and suggest the smallest change that fixes it.\n\nfunction total(items) {\n let sum = 0;\n for (let i = 0; i <= items.length; i++) sum += items[i];\n return sum;\n}';
const conflictingSchoolPrompt = 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.';
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
await localFiles(context);
const page = await context.newPage();
page.on('pageerror', error => report.pageErrors.push(error.message));
const requests = [];
page.on('request', request => requests.push({ url: request.url(), method: request.method() }));
const audit = async (targetPage = page) => {
  await openDetailsWith('technical-record', targetPage);
  await targetPage.waitForFunction(() => {
    try { return JSON.parse(document.getElementById('technical-record').textContent).review !== null; }
    catch { return false; }
  });
  return JSON.parse(await targetPage.locator('#technical-record').textContent()).review;
};
const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const waitSaved = async () => { await page.waitForFunction(key => localStorage.getItem(key) !== null, KEY); };
async function step(name, fn) {
  try { await fn(); report.checks.push({ name, status: 'pass' }); console.log(`PASS ${name}`); }
  catch (error) { report.checks.push({ name, status: 'fail', error: error.message }); throw error; }
}
async function openDetailsWith(id, targetPage = page) {
  // Use the actual Optional tools menu and category buttons. Do not force a
  // hidden pane/editor visible or automatically include a typed detail.
  const target = targetPage.locator(`#${id}`);
  const paneId = await target.evaluate(el => el.closest('[data-tool-pane]')?.dataset.toolPane ?? null);
  const tools = targetPage.locator('#optional-tools-dialog');
  if (paneId) {
    if (!await tools.evaluate(el => el.open)) await targetPage.locator('#optional-tools-button').click();
    const pane = targetPage.locator(`#tool-pane-${paneId}`);
    if (!await pane.isVisible()) {
      const menu = targetPage.locator('#tools-menu');
      if (!await menu.isVisible()) await targetPage.locator('#tools-back').click();
      const choice = targetPage.locator(`#tool-open-${paneId}`);
      if (!await choice.isVisible() && await targetPage.locator('#more-tools').isVisible()) await targetPage.locator('#more-tools').click();
      await choice.click();
    }
  } else {
    if (await tools.evaluate(el => el.open)) await targetPage.locator('#close-tools').click();
    if (await target.evaluate(el => Boolean(el.closest('#refinement-workspace'))) && !await targetPage.locator('#refinement-workspace').isVisible()) await targetPage.locator('#back-to-answers').click();
  }
  const ancestors = await targetPage.locator('details').filter({ has: targetPage.locator(`#${id}`) }).all();
  for (const details of ancestors) {
    if (!await details.evaluate(el => el.open) && await details.isVisible()) await details.locator(':scope > summary').click();
  }
  const pointId = await targetPage.locator(`#${id}`).evaluate(el => el.closest('#refinement-cards > [data-refinement-id]')?.dataset.refinementId ?? null);
  if (pointId) {
    const points = targetPage.locator('#refinement-cards > [data-refinement-id]');
    const ids = await points.evaluateAll(elements => elements.map(el => el.dataset.refinementId));
    const wanted = ids.indexOf(pointId);
    for (let moves = 0; moves < ids.length; moves++) {
      const current = await points.evaluateAll(elements => elements.findIndex(el => !el.hidden));
      if (current === wanted) break;
      assert.notEqual(current, -1, 'One refinement point must be visible before navigating');
      const button = targetPage.locator(current < wanted ? '#point-next' : '#point-back');
      assert.equal(await button.isVisible(), true, 'The requested point must be reachable through navigation');
      assert.equal(await button.isEnabled(), true);
      await button.click();
    }
    assert.equal(await points.nth(wanted).isVisible(), true);
  }
  const builderOption = await targetPage.locator(`#${id}`).evaluate(el => el.closest('.builder-option-details')?.id.replace(/^builder-fields-/, '') ?? null);
  if (builderOption) {
    const region = targetPage.locator(`#builder-fields-${builderOption}`);
    if (!await region.isVisible()) await targetPage.locator(`#builder-choice-${builderOption}`).click();
  }
  for (const details of ancestors) {
    if (!await details.evaluate(el => el.open)) await details.locator(':scope > summary').click();
  }
}
async function closeTechnical(targetPage = page) {
  const details = targetPage.locator('#technical-details');
  if (await details.evaluate(el => el.open)) await details.locator(':scope > summary').click();
  await targetPage.waitForFunction(() => document.getElementById('technical-record').textContent === '');
}
async function waitForAudit(path, expected, targetPage = page) {
  await openDetailsWith('technical-record', targetPage);
  await targetPage.waitForFunction(({ path, expected }) => {
    try {
      const record = JSON.parse(document.getElementById('technical-record').textContent).review;
      return path.reduce((value, key) => value?.[key], record) === expected;
    } catch { return false; }
  }, { path, expected });
}
async function dialogConfirm(name, targetPage = page) {
  await targetPage.locator('#preset-dialog[open]').waitFor();
  if (name !== undefined) await targetPage.locator('#dialog-name').fill(name);
  await targetPage.locator('#dialog-confirm').click();
  await targetPage.locator('#preset-dialog').waitFor({ state: 'hidden' });
}
async function dialogCancel(targetPage = page) {
  await targetPage.locator('#preset-dialog[open]').waitFor();
  await targetPage.locator('#dialog-cancel').click();
  await targetPage.locator('#preset-dialog').waitFor({ state: 'hidden' });
}
let customId;
try {
  await page.goto(base);
  await page.locator('#preset option[value="balanced"]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('#startup-error').isVisible(), false);
  assert.match(await page.locator('.sidebar-footer').textContent(), /PROTOTYPE 0\.12\.0/);
  await step('Guidance levels preserve the same typed editor, caret, help boundary and usable preview', async () => {
    assert.equal(await page.locator('body').getAttribute('data-guidance-level'), 'beginner');
    await page.locator('#prompt').fill('Research local community gardens.');
    await page.locator('#review').click();
    const field = page.locator('#refinement-cards > [data-refinement-id]:visible textarea');
    const fieldId = await field.getAttribute('id');
    const answer = 'Compare food access in US cities from 2020 to 2025.';
    await field.fill(answer);
    await field.evaluate(element => { element.setSelectionRange(4, 17, 'backward'); globalThis.__guidanceEditor = element; });
    const help = await page.locator('#help-level').inputValue();
    for (const level of ['intermediate', 'experienced', 'beginner']) {
      await page.locator('#guidance-level').selectOption(level);
      assert.equal(await page.locator('body').getAttribute('data-guidance-level'), level);
      assert.equal(await page.locator(`#${fieldId}`).inputValue(), answer);
      assert.deepEqual(await page.locator(`#${fieldId}`).evaluate(element => ({ same: element === globalThis.__guidanceEditor, start: element.selectionStart, end: element.selectionEnd, direction: element.selectionDirection })), { same: true, start: 4, end: 17, direction: 'backward' });
      assert.equal(await page.locator('#help-level').inputValue(), help);
      assert.equal(await page.locator('#revision-preview').isVisible(), false, 'Changing presentation does not automatically Build');
    }
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const preview = await page.locator('#revised-prompt').inputValue();
    for (const level of ['experienced', 'intermediate', 'beginner']) {
      await page.locator('#guidance-level').selectOption(level);
      assert.equal(await page.locator('#revised-prompt').inputValue(), preview);
      assert.equal(await page.locator('#revision-stale').isVisible(), false);
      assert.equal(await page.locator('#use-revision').isEnabled(), true);
    }
    await page.locator('#reset').click(); await dialogConfirm();
  });
  await step('Beginner guidance keeps the full optional menu reachable through More tools', async () => {
    await page.locator('#guidance-level').selectOption('beginner');
    await page.locator('#optional-tools-button').click();
    assert.equal(await page.locator('#tool-open-preferences').isVisible(), false);
    assert.equal(await page.locator('#more-tools').isVisible(), true);
    await page.locator('#more-tools').click();
    assert.equal(await page.locator('#tool-open-preferences').isVisible(), true);
    assert.equal(await page.locator('#tool-open-preferences').evaluate(element => document.activeElement === element), true);
    await page.locator('#tool-open-preferences').click();
    assert.match(await page.locator('#optional-tools-title').textContent(), /Review preferences/);
    await page.locator('#close-tools').click();
    assert.equal(await page.locator('#optional-tools-button').evaluate(element => document.activeElement === element), true);
  });
  await step('Practice categories preview choices and confirm before replacing occupied work', async () => {
    const existing = 'Explain photosynthesis for my fictional class.';
    await page.locator('#prompt').fill(existing);
    await page.locator('#example').click();
    assert.equal(await page.locator('#example-category option').count(), 7);
    await page.locator('#example-category').selectOption('writing');
    assert.equal(await page.locator('#example-choices button').count(), 2);
    await page.locator('#example-choices button').first().click();
    const selected = await page.locator('#example-preview').textContent();
    assert.match(await page.locator('#example-learning').textContent(), /reader|purpose|writing/i);
    assert.equal(await page.locator('#prompt').inputValue(), existing, 'Browsing examples does not change the source');
    await page.locator('#load-example').click();
    await page.locator('#preset-dialog[open]').waitFor();
    assert.match(await page.locator('#dialog-title').textContent(), /different draft/);
    await dialogCancel();
    assert.equal(await page.locator('#prompt').inputValue(), existing);
    assert.equal(await page.locator('#examples-dialog').isVisible(), true);
    await page.locator('#load-example').click(); await dialogConfirm();
    assert.equal(await page.locator('#prompt').inputValue(), selected);
    assert.equal(await page.locator('#review-area').isVisible(), false, 'Loading requires a later deliberate Review');
    await page.locator('#review').click();
    assert.match(await page.locator('#point-counter').textContent(), /^Point 1 of /);
    await page.locator('#reset').click(); await dialogConfirm();
  });
  await step('Show the problem quotes current conflicting instructions and routes a manual edit to their exact source', async () => {
    await page.locator('#prompt').fill(conflictingSchoolPrompt);
    await page.locator('#review').click();
    const current = page.locator('#refinement-cards > [data-refinement-id]:visible');
    assert.equal(await current.locator('.guidance-essential').isVisible(), true, 'Beginner mode retains essential conflict guidance');
    await current.getByRole('button', { name: 'Show the problem', exact: true }).click();
    assert.equal(await page.locator('#problem-dialog').isVisible(), true);
    const request = page.locator('#problem-quotes .problem-excerpt').filter({ hasText: 'Also provide the corrected code' });
    const quote = await request.locator('blockquote').textContent();
    assert.ok(quote.includes('Also provide the corrected code'));
    await request.getByRole('button', { name: 'Edit this part', exact: true }).click();
    assert.equal(await page.locator('#problem-dialog').isVisible(), false);
    assert.equal(await page.locator('#prompt').evaluate(element => document.activeElement === element), true);
    assert.equal(await page.locator('#prompt').evaluate(element => element.value.slice(element.selectionStart, element.selectionEnd)), quote);
    assert.equal(await page.locator('#prompt').inputValue(), conflictingSchoolPrompt, 'Showing a problem does not edit it');
    const edited = conflictingSchoolPrompt.replace(' Also provide the corrected code and explain how to fix it.', '');
    await page.locator('#prompt').fill(edited); await page.locator('#review').click();
    const length = page.locator('#refinement-cards > [data-refinement-id]:visible');
    assert.match(await length.locator('h3').textContent(), /word limits/);
    await length.getByRole('button', { name: 'Help me resolve it', exact: true }).click();
    assert.equal((await page.locator('#problem-quotes').textContent()).includes('Also provide the corrected code'), false, 'Removed instructions do not persist as current quotes');
    await page.locator('#problem-word-limit').fill('200'); await page.locator('#problem-use-length').click();
    await page.locator('#problem-dialog').waitFor({ state: 'hidden' });
    const preview = await page.locator('#revised-prompt').inputValue();
    assert.ok(preview.includes('Keep the response to at most 200 words.'));
    assert.equal(preview.includes('at least 500 words'), false);
    assert.equal(await page.locator('#prompt').inputValue(), edited, 'Guided changes affect an editable preview only');
    assert.equal(await page.locator('#use-revision').isEnabled(), true);
    await page.locator('#reset').click(); await dialogConfirm();
  });
  await step('A deliberate hints choice previews a narrow repair and current preview conflicts stay editable', async () => {
    const prompt = 'Help me debug my Java function. Give hints only. Also provide corrected code now.';
    await page.locator('#prompt').fill(prompt); await page.locator('#review').click();
    await page.locator('#refinement-cards > [data-refinement-id]:visible').getByRole('button', { name: 'Help me resolve it', exact: true }).click();
    await page.locator('[data-resolution="hints_only"]').click();
    await page.locator('#problem-dialog').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const repaired = await page.locator('#revised-prompt').inputValue();
    assert.equal(await page.locator('#prompt').inputValue(), prompt);
    assert.equal(repaired.includes('Also provide corrected code now.'), false);
    assert.match(repaired, /hint|guiding question/i);
    const reintroduced = repaired + '\n\nAlso provide corrected code now.';
    await page.locator('#revised-prompt').fill(reintroduced);
    assert.equal(await page.locator('#use-revision').isEnabled(), false);
    await page.locator('#preview-show-problem').click();
    assert.ok((await page.locator('#problem-quotes').textContent()).includes('Also provide corrected code now.'));
    const request = page.locator('#problem-quotes .problem-excerpt').filter({ hasText: 'Also provide corrected code now.' });
    const quote = await request.locator('blockquote').textContent();
    await request.getByRole('button', { name: 'Edit this part', exact: true }).click();
    assert.equal(await page.locator('#revised-prompt').evaluate(element => document.activeElement === element), true);
    assert.equal(await page.locator('#revised-prompt').evaluate(element => element.value.slice(element.selectionStart, element.selectionEnd)), quote);
    await page.locator('#revised-prompt').fill(repaired);
    assert.equal(await page.locator('#use-revision').isEnabled(), true);
    await page.locator('#reset').click(); await dialogConfirm();
  });
  await step('Fresh Reviews start first and optional tools do not count as required points', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(conflictingSchoolPrompt);
    await openDetailsWith('review'); await page.locator('#review').click();
    assert.match(await page.locator('#point-counter').textContent(), /^Point 1 of /);
    assert.equal(await page.locator('#refinement-cards [data-kind="builder"]').count(), 0);
    assert.equal(await page.locator('#optional-tools-dialog').isVisible(), false);
    assert.equal(await page.locator('#refinement-cards > [data-refinement-id]:visible').count(), 1);
    await page.locator('#point-next').click();
    assert.doesNotMatch(await page.locator('#point-counter').textContent(), /^Point 1 of /);
    await openDetailsWith('review'); await page.locator('#review').click();
    assert.match(await page.locator('#point-counter').textContent(), /^Point 1 of /);
    await openDetailsWith('prompt'); await page.locator('#prompt').fill('help');
    await openDetailsWith('review'); await page.locator('#review').click();
    await page.locator('[data-question-id="task"] .refinement-skip').click();
    assert.equal(await page.locator('#generate-revision').evaluate(el => document.activeElement === el), true, 'Skipping the sole issue reaches Build rather than an optional menu');
    await openDetailsWith('generate-revision'); await page.locator('#generate-revision').click();
    assert.equal(await page.locator('#revision-preview').isVisible(), false);
    assert.equal(await page.locator('#question-task').evaluate(el => document.activeElement === el), true);
    await openDetailsWith('reset'); await page.locator('#reset').click(); await dialogConfirm();
  });
  await step('The optional menu opens one detail editor and explicit Add controls the exact preview', async () => {
    const prompt = 'Explain photosynthesis.', audience = 'First-year art students studying environmental design.';
    const formatDetail = 'One row for each stage, using a short explanation.';
    await openDetailsWith('prompt'); await page.locator('#prompt').fill(prompt);
    await openDetailsWith('review'); await page.locator('#review').click();
    await page.locator('#open-prompt-builder').click();
    assert.equal(await page.locator('#optional-tools-dialog').isVisible(), true);
    assert.equal(await page.locator('[id^="builder-choice-"]').count(), 7);
    assert.equal(await page.locator('.builder-option-details:visible').count(), 0);
    await page.locator('#builder-choice-audience').click();
    assert.equal(await page.locator('.builder-option-details:visible').count(), 1);
    await page.locator('#builder-audience').fill(audience);
    assert.match(await page.locator('#builder-inclusion-audience').textContent(), /Not added yet/);
    await page.locator('#builder-add-audience').click();
    assert.equal(await page.locator('#builder-add-audience').isVisible(), false);
    assert.equal(await page.locator('#builder-status-audience').textContent(), 'Added');
    await page.locator('#builder-audience').fill('');
    assert.equal(await page.locator('#builder-status-audience').textContent(), 'Needs detail');
    await page.locator('#builder-audience').fill(audience);
    assert.equal(await page.locator('#builder-status-audience').textContent(), 'Added');
    await page.locator('#builder-choice-format').click();
    assert.equal(await page.locator('#builder-fields-audience').isVisible(), false);
    assert.equal(await page.locator('#builder-format-details').isVisible(), false);
    await page.locator('#builder-format').selectOption('table');
    await page.locator('#builder-format-detail').fill(formatDetail);
    await page.locator('#builder-add-format').click();
    assert.equal(await page.locator('#prompt').inputValue(), prompt, 'Adding details does not replace the source draft');
    assert.equal(await page.locator('#revision-preview').isVisible(), false, 'Adding is not automatic Build');
    await page.locator('#close-tools').click();
    await page.locator('#optional-tools-dialog').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#open-prompt-builder').evaluate(el => document.activeElement === el), true);
    assert.equal(await page.locator('#selected-details-summary').isVisible(), true);
    await openDetailsWith('generate-revision'); await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const proposal = await page.locator('#revised-prompt').inputValue();
    assert.equal(proposal.split(audience).length - 1, 1); assert.equal(proposal.split(formatDetail).length - 1, 1);
    assert.equal(await page.locator('#revision-additions-summary').isVisible(), true);
    await page.locator('#back-to-answers').click();
    await openDetailsWith('builder-audience');
    await page.locator('#builder-remove-audience').click();
    assert.equal(await page.locator('#builder-audience').inputValue(), audience, 'Removing preserves editable text');
    assert.equal(await page.locator('#builder-inclusion-audience').textContent(), 'Not added yet.');
    await page.locator('#optional-tools-dialog').press('Escape');
    await page.locator('#optional-tools-dialog').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#revision-stale').isVisible(), true);
    await openDetailsWith('generate-revision'); await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const reduced = await page.locator('#revised-prompt').inputValue();
    assert.equal(reduced.includes(audience), false); assert.equal(reduced.split(formatDetail).length - 1, 1);
    await openDetailsWith('reset'); await page.locator('#reset').click(); await dialogConfirm();
  });
  // Retained historical scenarios are preparation material, not executed v0.11
  // checks. Their old accordion/checkbox selectors need deliberate adaptation.
  async function legacyV010Scenarios() {
  await step('The flagged point and its sole clarification editor share one card', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill('help');
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    assert.match(await page.locator('#point-counter').textContent(), /^Point 1 of /, 'A fresh Review starts with its first recommended point');
    await page.locator('#question-task').waitFor();
    assert.ok((await page.locator('#analysis-summary').textContent()).trim().length > 10);
    const issue = page.locator('[data-question-id="task"]');
    assert.equal(await issue.count(), 1);
    assert.equal(await issue.locator('h3').count(), 1);
    assert.equal(await issue.locator('#question-task').count(), 1);
    assert.equal(await page.locator('#question-task').count(), 1);
    assert.ok(await page.locator('#refinement-cards > [data-refinement-id]:visible').count() <= 1);
    assert.equal(await page.locator('#questions, #answer-summary').count(), 0, 'The separate question and duplicate-answer sections are removed');
    assert.equal(await page.locator('#generate-revision').count(), 1);
    for (const id of ['suggestion-options', 'extra-options', 'review-details', 'model-options', 'evidence-options']) assert.equal(await page.locator(`#${id}`).evaluate(el => el.open), false, `${id} starts closed`);
    assert.equal(await page.locator('#criteria-coverage').evaluate(el => el.open), false);
    await issue.locator('.refinement-skip').click();
    assert.equal(await page.locator('#question-task').count(), 0);
    assert.equal(await page.locator('#builder-use-goal').evaluate(input => document.activeElement === input), true, 'Skipping the sole issue reaches the optional builder without focusing a hidden field');
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    assert.equal(await page.locator('#revision-preview').isVisible(), false, 'A missing task returns to its field instead of presenting a partial proposal');
    assert.equal(await page.locator('#question-task').evaluate(field => document.activeElement === field), true);
    assert.equal(await page.locator('#copy').isEnabled(), true, 'The original draft remains available to copy');
    const task = 'Explain photosynthesis for a middle-school biology class using three bullet points.';
    await page.locator('#question-task').fill(task);
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    assert.equal(await page.locator('#refinement-workspace').evaluate(el => el.open), false, 'Build collapses the earlier answers without clearing them');
    assert.ok((await page.locator('#revised-prompt').inputValue()).includes(task));
    assert.equal(await page.locator('#question-task').count(), 1, 'A resolved answer retains one editable home');
    await openDetailsWith('question-task');
    assert.equal(await page.locator('#question-task').inputValue(), task);
    assert.equal(await page.locator('[data-question-id="task"]').count(), 1);
    assert.equal(await page.locator('#ranking .model-card').count(), 0, 'Generate does not silently rerank the last Review');
    await openDetailsWith('criteria-coverage-view');
    assert.equal(await page.locator('#criteria-coverage-view tbody tr').count(), 167);
    assert.match(await page.locator('#criteria-coverage-view').textContent(), /other evidence|not a pass|not an observed usability/i);
    await page.locator('#reset').click();
    await dialogConfirm();
  });
  await step('Guided points preserve typed wording and caret through Back/Next without reviewing automatically', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill('Research local community gardens.');
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#draft-panel').evaluate(el => el.open), false);
    assert.equal(await page.locator('[data-flow-step="refine"]').getAttribute('aria-current'), 'step');
    assert.equal(await page.locator('#refinement-cards > [data-refinement-id]:visible').count(), 1);
    assert.equal(await page.locator('#point-back').isEnabled(), false);
    assert.equal(await page.locator('#point-next').isVisible(), true);
    const first = page.locator('#refinement-cards > [data-refinement-id]:visible textarea');
    const fieldId = await first.getAttribute('id');
    const answer = 'Focus on food access in US cities from 2020 to 2025.';
    await first.fill(answer);
    await first.evaluate(field => { field.setSelectionRange(6, 18, 'backward'); globalThis.__guidedEditor = field; });
    await openDetailsWith('technical-record');
    const before = await page.locator('#technical-record').textContent();
    await page.locator('#point-next').click();
    assert.equal(await page.locator('#refinement-cards > [data-refinement-id]:visible').count(), 1);
    await page.locator('#point-back').click();
    assert.equal(await page.locator(`#${fieldId}`).inputValue(), answer);
    assert.deepEqual(await page.locator(`#${fieldId}`).evaluate(field => ({ sameEditor: field === globalThis.__guidedEditor, start: field.selectionStart, end: field.selectionEnd, direction: field.selectionDirection })), { sameEditor: true, start: 6, end: 18, direction: 'backward' });
    assert.equal(await page.locator('#technical-record').textContent(), before, 'Navigation does not perform another Review or Build');
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.locator('#revision-preview').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#refinement-workspace').evaluate(el => el.open), false);
    assert.equal(await page.locator('[data-flow-step="preview"]').getAttribute('aria-current'), 'step');
    await page.locator('#back-to-answers').click();
    assert.equal(await page.locator('#refinement-workspace').evaluate(el => el.open), true);
    await openDetailsWith(fieldId);
    assert.equal(await page.locator(`#${fieldId}`).inputValue(), answer);
    await page.locator('#reset').click();
    await dialogConfirm();
    assert.equal(await page.locator('[data-flow-step="draft"]').getAttribute('aria-current'), 'step');
    assert.equal(await page.locator('#point-back').isVisible(), false);
    assert.equal(await page.locator('#point-next').isVisible(), false);
  });
  await step('Optional choices reveal detail forms and include only the selected details in the proposal', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill('Explain photosynthesis.');
    await openDetailsWith('review');
    await page.locator('#review').click();
    assert.match(await page.locator('#point-counter').textContent(), /^Point 1 of /);
    const audience = 'First-year art students studying environmental design.';
    const formatDetail = 'One row for each stage, using a short explanation.';
    await openDetailsWith('builder-audience');
    await page.locator('#builder-audience').fill(audience);
    await openDetailsWith('builder-format');
    await page.locator('#builder-format').selectOption('table');
    await page.locator('#builder-format-detail').fill(formatDetail);
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const proposal = await page.locator('#revised-prompt').inputValue();
    assert.ok(proposal.includes(audience)); assert.ok(proposal.includes(formatDetail));
    assert.equal(proposal.split(audience).length - 1, 1);
    await page.locator('#back-to-answers').click();
    await openDetailsWith('builder-use-audience');
    await page.locator('#builder-use-audience').uncheck();
    assert.equal(await page.locator('#builder-fields-audience').isVisible(), false);
    assert.equal(await page.locator('#builder-audience').inputValue(), audience, 'Deselection preserves the detail for returning to it');
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const reduced = await page.locator('#revised-prompt').inputValue();
    assert.equal(reduced.includes(audience), false, 'A retained but deselected detail must not enter the proposal');
    assert.ok(reduced.includes(formatDetail));
    await page.locator('#reset').click();
    await dialogConfirm();
  });
  await step('Editing the current preview clears resolved conflicts and identifies a genuinely remaining request', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(conflictingSchoolPrompt);
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    await openDetailsWith('revision-context');
    await page.locator('#revision-context').fill('this will be for java 17');
    await page.locator('#revision-goal').fill('It should not include any bugs or logical errors, without being overbuilt');
    await openDetailsWith('help-level');
    await page.locator('#help-level').selectOption('hints_only');
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.locator('#revision-preview').waitFor({ state: 'visible' });
    const generated = await page.locator('#revised-prompt').inputValue();
    assert.ok(generated.includes('Give hints only because I need to work out my own solution.'));
    assert.ok(generated.includes('Also provide the corrected code and explain how to fix it.'));
    assert.ok(generated.includes('Do not reveal the exact bug, a fix, or corrected code unless I explicitly ask for more help.'));
    const rangeEdit = generated.replace('Keep the response under 100 words, but write at least 500 words.', 'Keep the response between 100 - 500 words.');
    assert.notEqual(rangeEdit, generated, 'The word-range edit must change the generated preview');
    await page.locator('#revised-prompt').fill(rangeEdit);
    assert.equal(await page.locator('#use-revision').isEnabled(), false);
    assert.equal(await page.locator('#copy-revision').isEnabled(), false);
    assert.equal(await page.locator('#revision-conflict').isVisible(), true);
    assert.match(await page.locator('#revision-conflict-summary').textContent(), /current preview/i);
    assert.ok((await page.locator('#revision-conflict-details').textContent()).includes('Also provide the corrected code and explain how to fix it.'), 'The notice identifies the still-present request, rather than repeating an old word-limit flag');
    const resolved = rangeEdit.replace(' Also provide the corrected code and explain how to fix it.', '');
    await page.locator('#revised-prompt').fill(resolved);
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled && !document.getElementById('copy-revision').disabled);
    assert.equal(await page.locator('#revision-conflict').isVisible(), false);
    assert.match(await page.locator('#revision-availability').textContent(), /edited preview.*ready/i);
    assert.equal(await page.locator('#prompt').inputValue(), conflictingSchoolPrompt, 'Editing the proposal must not change the source draft');
    await page.locator('#revised-prompt').fill(resolved + '\n\nAlso provide the corrected code now.');
    assert.equal(await page.locator('#use-revision').isEnabled(), false);
    assert.equal(await page.locator('#copy-revision').isEnabled(), false);
    assert.equal(await page.locator('#revision-conflict').isVisible(), true);
    assert.ok((await page.locator('#revision-conflict-details').textContent()).includes('Also provide the corrected code now.'), 'Revalidation quotes the current conflicting instruction');
    await page.locator('#revised-prompt').fill(resolved);
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    await page.locator('#use-revision').click();
    assert.equal(await page.locator('#prompt').inputValue(), resolved, 'Use consumes the exact manually corrected preview');
    await page.locator('#reset').click();
    await dialogConfirm();
  });
  await step('Task-specific research questions and optional extras preserve actual answers and selected edits across Build and Undo', async () => {
    const research = 'Research local community gardens.';
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(research);
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#suggestion-options').evaluate(el => el.open), false);
    assert.equal(await page.locator('#suggestion-options').evaluate(el => el.parentElement.closest('#extra-options') === null), true, 'Extras have their own optional entry point');
    assert.match(await page.locator('#suggestion-options > summary').textContent(), /Extra refinements/);
    assert.ok(await page.locator('#refinement-cards > [data-refinement-id]:visible').count() <= 1);
    await openDetailsWith('question-research-scope');
    assert.match(await page.locator('#question-research-scope').getAttribute('placeholder'), /^For example:/);
    assert.equal(await page.locator('#question-research-scope').inputValue(), '', 'A helpful example is not a supplied answer');
    const scope = 'Compare how community gardens affect food access in US cities from 2020 to 2025.';
    const sources = 'Use official city records and primary studies; label missing evidence and disagreements.';
    await page.locator('#question-research-scope').fill(scope);
    await openDetailsWith('question-research-sources');
    await page.locator('#question-research-sources').fill(sources);
    const addon = page.locator('[data-suggestion="extra-source-trace"]');
    assert.equal(await addon.count(), 1);
    assert.equal(await addon.isChecked(), false);
    const edited = 'Use official city records and original studies; report missing evidence rather than inventing citations.';
    await openDetailsWith('text-extra-source-trace');
    assert.equal(await page.locator('#suggestions > .extra-refinement').count() <= 3, true);
    await page.locator('#text-extra-source-trace').fill(edited);
    assert.equal(await addon.isChecked(), false, 'Editing an instruction does not select it automatically');
    await addon.check();
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    const proposal = await page.locator('#revised-prompt').inputValue();
    assert.ok(proposal.includes(scope)); assert.ok(proposal.includes(sources));
    assert.equal(proposal.split(edited).length - 1, 1, 'Only the checked, edited instruction is included once');
    assert.equal(await page.locator('[data-suggestion="extra-source-trace"]').isChecked(), true);
    assert.equal(await page.locator('#question-research-scope').count(), 1, 'The resolved answer has one retained editor');
    assert.equal(await page.locator('[data-question-id="research-scope"]').getAttribute('data-kind'), 'answer');
    await openDetailsWith('response-checks-view');
    assert.match(await page.locator('#response-checks-view').textContent(), /sources and dates|appropriate sources/i);
    assert.match(await page.locator('#response-checks-view').textContent(), /not observed model ratings/i);

    const planning = 'Plan a community garden launch.';
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(planning);
    await openDetailsWith('generate-revision');
    await page.locator('#generate-revision').click();
    await page.waitForFunction(() => !document.getElementById('use-revision').disabled);
    await openDetailsWith('text-extra-source-trace');
    assert.equal(await page.locator('[data-suggestion="extra-source-trace"]').isChecked(), true);
    assert.equal(await page.locator('#text-extra-source-trace').inputValue(), edited);
    assert.match(await page.locator('.extra-refinement').filter({ has: page.locator('[data-suggestion="extra-source-trace"]') }).textContent(), /Previously selected/);
    assert.equal((await page.locator('#revised-prompt').inputValue()).split(edited).length - 1, 1);
    const otherChecks = await page.locator('[data-suggestion]:not([data-suggestion="extra-source-trace"])').evaluateAll(boxes => boxes.map(box => box.checked));
    assert.ok(otherChecks.every(checked => checked === false), 'Fresh optional recommendations remain unselected');
    await openDetailsWith('undo');
    await page.locator('#undo').click();
    assert.equal(await page.locator('#prompt').inputValue(), planning, 'Wizard Undo does not undo separately typed text');
    assert.equal(await page.locator('#revised-prompt').inputValue(), proposal);
    assert.equal(await page.locator('[data-suggestion="extra-source-trace"]').isChecked(), true);
    assert.equal(await page.locator('#text-extra-source-trace').inputValue(), edited);
    assert.equal(await page.locator('#use-revision').isEnabled(), false, 'Restored research proposal is stale against the typed planning source');
    await page.locator('#reset').click();
    await dialogConfirm();
    assert.equal(await page.locator('[data-suggestion]').count(), 0, 'Start over removes optional choices as well as their text');
  });
  await step('Typing and preset selection do not review, save, or send', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(draft);
    await openDetailsWith('preset');
    await page.locator('#preset').selectOption('writing-help');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#review-area').isVisible(), false);
    assert.equal(await page.locator('#audit').textContent(), '');
    assert.equal(await saved(), null);
    assert.ok(requests.every(r => r.url.startsWith(base)));
    await page.locator('#preset').selectOption('balanced');
  });
  await step('Manual review connects interpretation, optional text, ranking and source calculations', async () => {
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#task').inputValue(), 'debugging');
    assert.match(await page.locator('#help-level option[value="diagnosis_only"]').textContent(), /Find the problem only/);
    assert.match(await page.locator('#help-level option[value="full_solution"]').textContent(), /explanation and fix/);
    assert.ok(await page.locator('[data-suggestion]').count() > 0);
    assert.ok(await page.locator('#ranking .model-card').count() >= 1);
    assert.equal(await page.locator('#model-options').evaluate(el => el.open), false);
    assert.equal(await page.locator('#evidence-options').evaluate(el => el.open), false);
    await page.locator('.nav-item[href="#recommendations"]').click();
    assert.equal(await page.locator('#model-options').evaluate(el => el.open), true, 'Optional navigation opens its containing disclosure');
    await page.locator('.nav-item[href="#evidence"]').click();
    assert.equal(await page.locator('#evidence-options').evaluate(el => el.open), true);
  });
  await step('Ordinary breakdowns explain the review without showing developer data', async () => {
    assert.equal(await page.locator('#technical-details').evaluate(el => el.open), false);
    assert.equal(await page.locator('#technical-record').textContent(), '');
    await openDetailsWith('policy-view');
    await openDetailsWith('analysis-record');
    assert.ok(await page.locator('#policy-view .readable-section').count() > 0);
    assert.ok(await page.locator('#analysis-record .readable-section').count() > 0);
    assert.match(await page.locator('#policy-view').textContent(), /published result|published value|comparison/i);
    assert.equal(await page.locator('#policy-view pre, #analysis-record pre, #audit pre, #source-view pre, #library-view pre').count(), 0);
    assert.doesNotMatch(await page.locator('#policy-view').textContent(), /"activeMetrics"|"labelPolicy"|"normalization"/);
    assert.equal(await page.locator('#technical-record').textContent(), '');
  });
  await step('Developer opt-in retains the actual source records and calculations', async () => {
    const record = await audit();
    assert.equal(record.input.prompt, draft);
    assert.equal(record.task.taskId, 'debugging');
    assert.ok(record.calculations.length > 0);
    assert.equal(record.calculations[0].weight, 1);
    assert.ok(record.calculations[0].evidenceRecords.length > 0);
    assert.ok(record.sources.some(s => s.id === 'livebench-2026-10-25'));
    assert.equal(record.labelPolicy.status, 'provisional_unvalidated');
    await closeTechnical();
    await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.screenshot({ path: join(output, 'desktop-review.png'), fullPage: true });
  });
  await step('Selected editable addition is reversible and results become stale', async () => {
    const box = page.locator('[data-suggestion]').first();
    const id = await box.getAttribute('data-suggestion');
    const addition = 'Keep unrelated behavior intact. This fictional text was edited in the wizard.';
    await openDetailsWith(`text-${id}`);
    await page.locator(`#text-${id}`).fill(addition);
    await box.check();
    assert.equal(await page.locator('#prompt').inputValue(), draft);
    await openDetailsWith('apply-suggestions');
    await page.locator('#apply-suggestions').click();
    assert.equal(await page.locator('#prompt').inputValue(), `${draft}\n\n${addition}`);
    await openDetailsWith('stale');
    await openDetailsWith('evidence-stale');
    assert.equal(await page.locator('#stale').isVisible(), true);
    assert.equal(await page.locator('#models-stale').isVisible(), true);
    assert.equal(await page.locator('#evidence-stale').isVisible(), true);
    assert.equal((await audit()).input.prompt, draft);
    await openDetailsWith('undo');
    await page.locator('#undo').click();
    assert.equal(await page.locator('#prompt').inputValue(), draft);
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(`${draft}\n\nA temporary manual edit.`);
    await page.locator('#restore').click();
    assert.equal(await page.locator('#prompt').inputValue(), draft);
    assert.equal(await page.locator('#original').textContent(), draft);
  });
  await step('Task correction keeps explanation separate from coding performance', async () => {
    await openDetailsWith('task');
    await page.locator('#task').selectOption('explain_code');
    assert.match(await page.locator('#help-level option[value="diagnosis_only"]').textContent(), /Feedback only/);
    assert.match(await page.locator('#help-level option[value="full_solution"]').textContent(), /complete answer/);
    await page.locator('#task-description').fill('Explain the existing code without changing it.');
    assert.equal(await page.locator('#stale').isVisible(), true);
    assert.equal((await audit()).task.taskId, 'debugging');
    await page.locator('#apply-task').click();
    await waitForAudit(['task', 'taskId'], 'explain_code');
    assert.equal((await audit()).task.corrected, true);
    assert.equal((await audit()).profile.activeMetrics.length, 0);
    assert.equal(await page.locator('#ranking .model-card').count(), 0);
    assert.match(await page.locator('#ranking-summary').textContent(), /not have enough matching evidence/i);
  });
  await step('Preset switching protects unsaved changes, with an explicit discard path', async () => {
    await openDetailsWith('offerFormat');
    await page.locator('#offerFormat').uncheck();
    await page.locator('#preset').selectOption('writing-help');
    await page.locator('#preset-dialog[open]').waitFor();
    await dialogCancel();
    assert.equal(await page.locator('#preset').inputValue(), 'balanced');
    assert.equal(await page.locator('#offerFormat').isChecked(), false);
    await page.locator('#preset').selectOption('writing-help');
    await dialogConfirm();
    assert.equal(await page.locator('#preset').inputValue(), 'writing-help');
    await page.locator('#preset').selectOption('balanced');
  });
  await step('Save as, field-only Remember, Save and one default persist only preferences', async () => {
    await openDetailsWith('save-as');
    await page.locator('#save-as').click();
    await page.locator('#dialog-name').fill('   ');
    await page.locator('#dialog-confirm').click();
    assert.equal(await page.locator('#preset-dialog').isVisible(), true);
    assert.equal(await page.locator('#dialog-name').evaluate(el => el.validity.valid), false);
    await dialogConfirm('Fictional evaluation preset');
    await waitSaved();
    customId = await page.locator('#preset').inputValue();
    assert.ok(!['balanced', 'writing-help', 'coding-help'].includes(customId));
    await page.locator('#offerFormat').uncheck();
    await page.locator('#offerContext').uncheck();
    await page.locator('#remember-field').selectOption('offerFormat');
    await page.locator('#remember').click();
    await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).presets.find(p => p.id === id).settings.offerFormat === false, { key: KEY, id: customId });
    let state = await saved();
    assert.equal(state.presets.find(p => p.id === customId).settings.offerContext, true);
    assert.equal(await page.locator('#offerContext').isChecked(), false);
    assert.match(await page.locator('#preset-state').textContent(), /Changes for this review only/);
    await page.locator('#save').click();
    await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).presets.find(p => p.id === id).settings.offerContext === false, { key: KEY, id: customId });
    await openDetailsWith('make-default');
    await page.locator('#make-default').click();
    await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).defaultId === id, { key: KEY, id: customId });
    state = await saved();
    assert.deepEqual(Object.keys(state).sort(), ['defaultId', 'presets', 'schemaVersion']);
    const allowed = ['excludedFamilies', 'offerAssumptions', 'offerContext', 'offerFormat', 'priority', 'requireVerifiedFree'];
    for (const preset of state.presets) {
      assert.deepEqual(Object.keys(preset.settings).sort(), allowed.toSorted());
      assert.deepEqual(Object.keys(preset).sort(), ['id', 'name', 'settings', 'updatedAt', 'version']);
    }
    assert.ok(!JSON.stringify(state).includes('Find the bug'));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [KEY]);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  });
  await step('Optional AI preview displays exact draft and sends no network request', async () => {
    await openDetailsWith('remote-preview');
    const before = requests.length;
    await page.locator('#remote-preview').click();
    const preview = await page.locator('#remote-payload').textContent();
    assert.ok(preview.includes(draft));
    assert.match(preview, /No service connected/);
    assert.match(preview, /nothing is being sent/i);
    assert.equal(await page.locator('#remote-payload pre').count(), 0);
    assert.equal(requests.length, before);
    await page.locator('#cancel-remote').click();
    assert.equal(await page.locator('#remote-content').isVisible(), false);
    assert.equal(await page.locator('#remote-payload').textContent(), '');
    assert.equal(requests.length, before);
  });
  await step('Unsupported preview capture preserves draft and explains paste recovery', async () => {
    await openDetailsWith('capture');
    await page.locator('#capture').click();
    assert.match(await page.locator('#status').textContent(), /Paste a draft/);
    assert.equal(await page.locator('#prompt').inputValue(), draft);
  });
  await step('Start over requires confirmation for session work; reload clears content while saved default survives', async () => {
    const before = await saved();
    await page.locator('#home-link').click();
    assert.equal(await page.locator('#prompt').inputValue(), draft);
    assert.equal(await page.locator('#review-area').isVisible(), true);
    await page.locator('#reset').click();
    assert.match(await page.locator('#dialog-title').textContent(), /Clear this prompt session/);
    await dialogCancel();
    assert.equal(await page.locator('#prompt').inputValue(), draft);
    assert.equal(await page.locator('#review-area').isVisible(), true);
    assert.deepEqual(await saved(), before);
    await page.locator('#reset').click();
    await dialogConfirm();
    assert.equal(await page.locator('#prompt').inputValue(), '');
    assert.equal(await page.locator('#audit').textContent(), '');
    assert.equal(await page.locator('#review-area').isVisible(), false);
    assert.equal(await page.locator('#technical-record').textContent(), '');
    assert.equal(await page.locator('#technical-details').evaluate(el => el.open), false);
    assert.match(await page.locator('#status').textContent(), /fresh start/i);
    assert.equal(await page.locator('#preset').inputValue(), customId);
    assert.deepEqual(await saved(), before);
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill('A fictional unsaved private draft for reload verification.');
    await page.reload();
    await page.locator('#preset option').last().waitFor({ state: 'attached' });
    await page.waitForFunction(id => document.getElementById('preset').value === id, customId);
    assert.equal(await page.locator('#prompt').inputValue(), '');
    assert.equal(await page.locator('#original').textContent(), 'No original captured yet.');
    assert.equal(await page.locator('#audit').textContent(), '');
    assert.equal(await page.locator('#offerFormat').isChecked(), false);
    assert.equal(await page.locator('#offerContext').isChecked(), false);
  });
  await step('Dismissal preserves the draft until Start over is confirmed', async () => {
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill(draft);
    await openDetailsWith('review');
    await page.locator('#review').click();
    await page.locator('#review-area').waitFor({ state: 'visible' });
    await page.locator('#dismiss').click();
    await openDetailsWith('prompt');
    await page.locator('#prompt').fill('A new fictional draft after dismissal.');
    assert.equal(await page.locator('#review-area').isVisible(), false);
    await page.evaluate(() => {
      document.getElementById('review').click();
      document.getElementById('reset').click();
    });
    assert.equal(await page.locator('#prompt').inputValue(), 'A new fictional draft after dismissal.');
    await dialogConfirm();
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#review-area').isVisible(), false);
    assert.equal(await page.locator('#audit').textContent(), '');
    assert.equal(await page.locator('#prompt').inputValue(), '');
  });
  await step('Deleting the default leaves neutral settings for the next session', async () => {
    await openDetailsWith('delete-preset');
    await page.locator('#delete-preset').click();
    await dialogConfirm();
    await page.waitForFunction(({ key, id }) => !JSON.parse(localStorage.getItem(key)).presets.some(p => p.id === id), { key: KEY, id: customId });
    assert.equal((await saved()).defaultId, '');
    await page.reload();
    await page.waitForFunction(() => document.getElementById('preset').options.length > 1);
    assert.equal(await page.locator('#preset').inputValue(), '');
    assert.equal(await page.locator('#offerFormat').isChecked(), true);
    assert.equal(await page.locator('#offerContext').isChecked(), true);
  });
  await step('Remember from neutral saves only one selected field and leaves other edits temporary', async () => {
    await openDetailsWith('offerFormat');
    await page.locator('#offerFormat').uncheck();
    await page.locator('#offerContext').uncheck();
    await page.locator('#remember-field').selectOption('offerFormat');
    await page.locator('#remember').click();
    await dialogConfirm('Fictional single remembered preference');
    const id = await page.locator('#preset').inputValue();
    await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).presets.some(p => p.id === id), { key: KEY, id });
    const stored = (await saved()).presets.find(p => p.id === id);
    assert.equal(stored.settings.offerFormat, false);
    assert.equal(stored.settings.offerContext, true);
    assert.equal(await page.locator('#offerContext').isChecked(), false);
    assert.match(await page.locator('#preset-state').textContent(), /Changes for this review only/);
    assert.equal((await saved()).defaultId, '');
    await page.locator('#reset').click();
    assert.equal(await page.locator('#preset-dialog').isVisible(), false);
    assert.equal(await page.locator('#preset').inputValue(), '');
  });
  await step('Narrow layout fits the viewport and preserves access to draft controls', async () => {
    await closeTechnical();
    await page.setViewportSize({ width: 430, height: 932 });
    await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await page.locator('#capture').isVisible(), true);
    assert.equal(await page.locator('#prompt').isVisible(), true);
    const layout = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
    assert.ok(layout.scroll <= layout.width + 1, `Horizontal overflow ${layout.scroll}px in ${layout.width}px viewport`);
    await page.screenshot({ path: join(output, 'mobile-ready.png'), fullPage: true });
  });
  let extensionContext, extensionPage, extensionWorkspace;
  await step('Extension API branch handles unsupported capture without changing or persisting prompt', async () => {
    extensionContext = await browser.newContext();
    await localFiles(extensionContext);
    await extensionContext.addInitScript(() => {
      const store = {};
      globalThis.__captureCalls = 0;
      globalThis.__stored = store;
      globalThis.__captureResponse = { ok: false, code: 'UNSUPPORTED_SITE', message: 'Unsupported source. Paste your draft instead.' };
      globalThis.chrome = {
        runtime: { id: 'isolated-ui-test', sendMessage: async () => { globalThis.__captureCalls++; return globalThis.__captureResponse; } },
        storage: { local: { get: async key => ({ [key]: store[key] }), set: async values => Object.assign(store, values) } }
      };
    });
    extensionPage = await extensionContext.newPage();
    extensionPage.on('pageerror', error => report.pageErrors.push(error.message));
    await extensionPage.goto(`${base}/wizard.html?sourceTabId=7`);
    await extensionPage.waitForFunction(() => document.getElementById('preset').options.length > 1);
    await openDetailsWith('prompt', extensionPage);
    await extensionPage.locator('#prompt').fill('A fictional draft to preserve on unsupported capture.');
    assert.equal(await extensionPage.evaluate(() => globalThis.__captureCalls), 0);
    await openDetailsWith('capture', extensionPage);
    await extensionPage.locator('#capture').click();
    await extensionPage.waitForFunction(() => document.getElementById('status').textContent.includes('Unsupported source'));
    assert.equal(await extensionPage.evaluate(() => globalThis.__captureCalls), 1);
    assert.equal(await extensionPage.locator('#prompt').inputValue(), 'A fictional draft to preserve on unsupported capture.');
    assert.deepEqual(await extensionPage.evaluate(() => globalThis.__stored), {});
    assert.equal(await extensionPage.locator('#review-area').isVisible(), false);
  });
  await step('Undo after Use restores the draft, context, answers, selected text and editable proposal', async () => {
    const prompt = await extensionPage.locator('#prompt').inputValue();
    await openDetailsWith('current-model', extensionPage);
    await extensionPage.locator('#current-model').fill('A fictional user-supplied configuration');
    await openDetailsWith('review', extensionPage);
    await extensionPage.locator('#review').click();
    await extensionPage.locator('#review-area').waitFor({ state: 'visible' });
    const extraContext = 'The fictional report is for my class project group.';
    const goal = 'Summarize the supplied report for that group.';
    const answer = 'Use the supplied class report as the only source.';
    const addition = 'Keep my terminology and ask before assuming missing facts.';
    await openDetailsWith('revision-context', extensionPage);
    await extensionPage.locator('#revision-context').fill(extraContext);
    await extensionPage.locator('#revision-goal').fill(goal);
    await openDetailsWith('question-context', extensionPage);
    await extensionPage.locator('#question-context').fill(answer);
    await openDetailsWith('help-level', extensionPage);
    await extensionPage.locator('#help-level').selectOption('hints_only');
    await openDetailsWith('text-context', extensionPage);
    await extensionPage.locator('#text-context').fill(addition);
    await extensionPage.locator('[data-suggestion="context"]').check();
    await openDetailsWith('generate-revision', extensionPage);
    await extensionPage.locator('#generate-revision').click();
    await extensionPage.locator('#revision-preview').waitFor({ state: 'visible' });
    const proposal = await extensionPage.locator('#revised-prompt').inputValue();
    assert.ok(proposal.includes(extraContext));
    assert.ok(proposal.includes(answer));
    assert.ok(proposal.includes(addition));
    assert.equal(await extensionPage.locator('#use-revision').isEnabled(), true);
    await extensionPage.locator('#use-revision').click();
    assert.equal(await extensionPage.locator('#prompt').inputValue(), proposal);
    assert.equal(await extensionPage.locator('#revision-context').inputValue(), '');
    assert.equal(await extensionPage.locator('#revision-goal').inputValue(), '');
    assert.equal(await extensionPage.locator('#help-level').inputValue(), 'unspecified');
    assert.equal(await extensionPage.locator('[data-kind="answer"]').count(), 0);
    assert.equal(await extensionPage.locator('#revision-preview').isVisible(), false);
    await openDetailsWith('undo', extensionPage);
    await extensionPage.locator('#undo').click();
    assert.equal(await extensionPage.locator('#prompt').inputValue(), prompt);
    assert.equal(await extensionPage.locator('#revision-context').inputValue(), extraContext);
    assert.equal(await extensionPage.locator('#revision-goal').inputValue(), goal);
    assert.equal(await extensionPage.locator('#question-context').count(), 1, 'Undo restores one answer editor');
    await openDetailsWith('question-context', extensionPage);
    assert.equal(await extensionPage.locator('#question-context').inputValue(), answer, 'Resolved answers remain editable in their original flow');
    assert.equal(await extensionPage.locator('#help-level').inputValue(), 'hints_only');
    assert.equal(await extensionPage.locator('[data-suggestion="context"]').isChecked(), true);
    assert.equal(await extensionPage.locator('#text-context').inputValue(), addition);
    assert.equal(await extensionPage.locator('#revised-prompt').inputValue(), proposal);
    assert.equal(await extensionPage.locator('#revision-preview').isVisible(), true);
    assert.equal(await extensionPage.locator('#use-revision').isEnabled(), true);
    extensionWorkspace = { prompt, extraContext, goal, answer, addition, proposal, review: await audit(extensionPage) };
  });
  await step('Capture cancellation preserves the workspace; confirmed capture clears context and waits for Review', async () => {
    const { prompt, extraContext, goal, answer, addition, proposal, review: oldAudit } = extensionWorkspace;
    await extensionPage.evaluate(prompt => {
      globalThis.__captureResponse = { ok: true, prompt, product: 'Gemini', modelLabel: null, identityStatus: 'unknown', capturedAt: '2026-11-15T12:00:00Z', source: 'manual_capture' };
    }, prompt);
    await openDetailsWith('capture', extensionPage);
    await extensionPage.locator('#capture').click();
    await extensionPage.locator('#preset-dialog[open]').waitFor();
    assert.match(await extensionPage.locator('#dialog-title').textContent(), /Load a different draft/);
    await dialogCancel(extensionPage);
    assert.equal(await extensionPage.locator('#prompt').inputValue(), prompt);
    assert.equal(await extensionPage.locator('#revision-context').inputValue(), extraContext);
    assert.equal(await extensionPage.locator('#revised-prompt').inputValue(), proposal);
    assert.deepEqual(await audit(extensionPage), oldAudit);
    await openDetailsWith('capture', extensionPage);
    await extensionPage.locator('#capture').click();
    await dialogConfirm(undefined, extensionPage);
    await extensionPage.waitForFunction(() => document.getElementById('status').textContent.startsWith('Captured the Gemini'));
    assert.equal(await extensionPage.locator('#prompt').inputValue(), prompt);
    assert.equal(await extensionPage.locator('#product').inputValue(), 'Gemini');
    assert.equal(await extensionPage.locator('#current-model').inputValue(), '');
    assert.equal(await extensionPage.locator('#revision-context').inputValue(), '');
    assert.equal(await extensionPage.locator('#revision-goal').inputValue(), '');
    assert.equal(await extensionPage.locator('#help-level').inputValue(), 'unspecified');
    assert.equal(await extensionPage.locator('#revised-prompt').inputValue(), '');
    assert.equal(await extensionPage.locator('#refinement-cards textarea, #refinement-more textarea, [data-suggestion]').count(), 0);
    assert.equal(await extensionPage.locator('#review-area').isVisible(), false);
    assert.equal(await extensionPage.locator('#technical-record').textContent(), '');
    assert.deepEqual(await extensionPage.evaluate(() => globalThis.__stored), {});
    await openDetailsWith('review', extensionPage);
    await extensionPage.locator('#review').click();
    await waitForAudit(['productContext', 'product'], 'Gemini', extensionPage);
    const record = await audit(extensionPage);
    assert.equal(record.currentModel.identityStatus, 'unknown');
    assert.equal(record.productContext.source, 'manual_capture');
    await openDetailsWith('undo', extensionPage);
    await extensionPage.locator('#undo').click();
    assert.equal(await extensionPage.locator('#prompt').inputValue(), prompt);
    assert.equal(await extensionPage.locator('#product').inputValue(), 'unknown');
    assert.equal(await extensionPage.locator('#current-model').inputValue(), 'A fictional user-supplied configuration');
    assert.equal(await extensionPage.locator('#revision-context').inputValue(), extraContext);
    assert.equal(await extensionPage.locator('#revision-goal').inputValue(), goal);
    assert.equal(await extensionPage.locator('#question-context').count(), 1);
    assert.equal(await extensionPage.locator('#question-context').inputValue(), answer);
    assert.equal(await extensionPage.locator('[data-suggestion="context"]').isChecked(), true);
    assert.equal(await extensionPage.locator('#text-context').inputValue(), addition);
    assert.equal(await extensionPage.locator('#revised-prompt').inputValue(), proposal);
    assert.deepEqual(await audit(extensionPage), oldAudit);
    await extensionContext.close();
  });
  }
  report.checks.push({ name: 'Retained v0.10 broad UI and mocked-capture scenarios', status: 'not_tested', reason: 'Historical scenario function retained but not invoked; requires adaptation to the v0.11 dialog and explicit Add interactions.' });
  assert.deepEqual(report.pageErrors, []);
  assert.ok(requests.every(r => r.url.startsWith(base)));
  report.status = 'pass';
} catch (error) {
  report.status = 'fail'; report.error = error.stack;
  await page.screenshot({ path: join(output, 'failure.png'), fullPage: true }).catch(() => {});
  console.error(error);
  process.exitCode = 1;
} finally {
  await writeFile(join(output, 'ui-browser-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
