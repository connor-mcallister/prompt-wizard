/** Real DOM fixtures only; these are not live, signed-in chat-service tests. */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { prepareComposer, commitComposer, cancelComposer } from '../extension/fill.js';
import { CHAT_DESTINATIONS } from '../extension/core/browser-handoff.js';

const moduleSpecifier = process.env.CODEX_NODE_MODULES
  ? pathToFileURL(join(process.env.CODEX_NODE_MODULES, 'playwright', 'index.mjs')).href : 'playwright';
const { chromium } = await import(moduleSpecifier);
const browser = await chromium.launch({ channel: process.env.PW_BROWSER_CHANNEL || 'chrome', headless: true });
const page = await browser.newPage();
const selectors = ['#chat-composer'];
let serial = 0, passed = 0;
const token = () => `fixture-operation-${++serial}`;
const run = (fn, ...args) => page.evaluate(new Function('args', `return (${fn.toString()})(...args);`), args);
const reset = async html => { await page.goto('about:blank'); await page.setContent(html); };
const check = async (name, execute) => { await execute(); passed++; console.log(`PASS ${name}`); };
const value = () => page.locator('#chat-composer').inputValue();
try {
  await check('textarea preserves full text and whitespace, input event, no submission and no retained operation', async () => {
    await reset('<form><textarea id="chat-composer"></textarea><button>Send</button></form>');
    await page.evaluate(() => { window.submits = 0; window.inputs = 0; document.querySelector('form').addEventListener('submit', e => { e.preventDefault(); window.submits++; }); document.querySelector('textarea').addEventListener('input', () => window.inputs++); });
    const id = token(), text = '  Keep leading spaces.\n\n' + 'Complete content beyond the first forty characters. '.repeat(8) + '\nTrailing spaces  \n';
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    assert.deepEqual(await run(commitComposer, text, selectors, id), { ok: true, code: 'FILLED' });
    assert.equal(await value(), text);
    assert.deepEqual(await page.evaluate(() => [window.inputs, window.submits, globalThis[Symbol.for('promptWizard.composerPrefill.v1')].active]), [1, 0, null]);
  });
  await check('rich editor preserves multi-line prompt without submitting', async () => {
    await reset('<form><div id="chat-composer" contenteditable="true" role="textbox" style="white-space:pre-wrap;min-height:60px"></div><button>Send</button></form>');
    const id = token(), text = 'First line\n\nSecond line with  spaces.';
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    assert.equal((await run(commitComposer, text, selectors, id)).code, 'FILLED');
    // Chrome represents the blank line as its own <div><br></div>. Its
    // innerText adds an extra layout newline; the complete DOM retains two.
    assert.equal(await page.locator('#chat-composer').innerHTML(), 'First line<div><br></div><div>Second line with  spaces.</div>');
  });
  await check('nonempty textarea, whitespace and rich draft are never overwritten', async () => {
    for (const html of ['<textarea id="chat-composer">My existing draft.</textarea>', '<textarea id="chat-composer">  </textarea>', '<div id="chat-composer" contenteditable="true">My rich draft.</div>', '<div id="chat-composer" contenteditable="true" style="min-height:40px"><span contenteditable="false">Attachment</span></div>', '<div id="chat-composer" contenteditable="true" style="min-height:40px"><img alt="Attached image"></div>', '<div id="chat-composer" contenteditable="true" style="min-height:40px"><span data-attachment aria-label="Attached file"></span></div>']) {
      await reset(html); const id = token();
      const before = await page.locator('#chat-composer').evaluate(el => el.value ?? el.innerText);
      assert.equal((await run(prepareComposer, selectors, id)).code, 'NONEMPTY_COMPOSER');
      assert.equal((await run(commitComposer, 'Replacement', selectors, id)).ok, false);
      assert.equal(await page.locator('#chat-composer').evaluate(el => el.value ?? el.innerText), before);
    }
  });
  await check('multiple matching composers are refused; overlapping selectors do not create false ambiguity', async () => {
    await reset('<textarea id="chat-composer"></textarea><textarea class="chat-composer"></textarea>');
    assert.equal((await run(prepareComposer, ['#chat-composer', '.chat-composer'], token())).code, 'AMBIGUOUS_COMPOSER');
    const id = token(); assert.equal((await run(prepareComposer, ['#chat-composer', 'textarea#chat-composer'], id)).code, 'READY');
    await run(cancelComposer, id);
  });
  await check('unrelated editable fields are not generic fallback targets', async () => {
    await reset('<textarea id="search-box"></textarea><div contenteditable="true">A private unrelated draft.</div>');
    assert.equal((await run(prepareComposer, selectors, token(), 20)).code, 'NO_COMPOSER');
    assert.equal(await page.locator('#search-box').inputValue(), '');
    assert.equal(await page.locator('[contenteditable]').innerText(), 'A private unrelated draft.');
  });
  await check('hidden, transparent, inert, disabled, readonly and noneditable targets are refused', async () => {
    for (const html of ['<textarea id="chat-composer" style="visibility:hidden"></textarea>', '<div style="opacity:0"><textarea id="chat-composer"></textarea></div>', '<div inert><textarea id="chat-composer"></textarea></div>', '<textarea id="chat-composer" disabled></textarea>', '<textarea id="chat-composer" readonly></textarea>', '<input id="chat-composer">', '<div id="chat-composer">Not an editor</div>', '<textarea id="chat-composer"></textarea><div style="position:fixed;inset:0;background:white"></div>', '<textarea id="chat-composer" style="clip-path:inset(100%)"></textarea>']) {
      await reset(html);
      assert.equal((await run(prepareComposer, selectors, token(), 20)).code, 'NO_COMPOSER');
    }
  });
  await check('late composer can be prepared without changing an unrelated box', async () => {
    await reset('<textarea id="search-box">Search stays untouched</textarea>');
    const id = token(), pending = run(prepareComposer, selectors, id, 2000);
    await page.evaluate(() => { const box = document.createElement('textarea'); box.id = 'chat-composer'; document.body.append(box); });
    assert.equal((await pending).code, 'READY');
    assert.equal(await page.locator('#search-box').inputValue(), 'Search stays untouched');
    await run(cancelComposer, id);
  });
  await check('cancellation promptly ends a pending wait and prevents commit', async () => {
    await reset('<p>Loading</p>'); const id = token(), pending = run(prepareComposer, selectors, id, 10000);
    await page.waitForFunction(() => !!globalThis[Symbol.for('promptWizard.composerPrefill.v1')]?.active);
    await run(cancelComposer, id);
    assert.equal((await pending).code, 'CANCELLED');
    await page.evaluate(() => { document.body.innerHTML = '<textarea id="chat-composer"></textarea>'; });
    assert.equal((await run(commitComposer, 'Must not appear', selectors, id)).code, 'CANCELLED');
    assert.equal(await value(), '');
  });
  await check('cancel-before-prepare tombstone prevents out-of-order injection', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); const id = token();
    await run(cancelComposer, id);
    assert.equal((await run(prepareComposer, selectors, id)).code, 'CANCELLED');
    assert.equal(await value(), '');
    for (let i = 0; i < 30; i++) await run(cancelComposer, token());
    assert.ok(await page.evaluate(() => globalThis[Symbol.for('promptWizard.composerPrefill.v1')].cancelled.size <= 16));
  });
  await check('user typing or focus during prepare wins and leaves the user draft intact', async () => {
    await reset('<textarea id="other"></textarea>'); const id = token(), pending = run(prepareComposer, selectors, id, 10000);
    await page.waitForFunction(() => !!globalThis[Symbol.for('promptWizard.composerPrefill.v1')]?.active);
    await page.locator('#other').focus(); await page.keyboard.type('User intent');
    assert.equal((await pending).code, 'USER_INTERACTION');
    assert.equal(await page.locator('#other').inputValue(), 'User intent');
  });
  await check('restored text after prepare is preserved at commit', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); const id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    await page.evaluate(() => { document.querySelector('textarea').value = 'Restored user draft'; });
    assert.equal((await run(commitComposer, 'Must not replace', selectors, id)).code, 'NONEMPTY_COMPOSER');
    assert.equal(await value(), 'Restored user draft');
  });
  await check('focus handler restoring a draft is checked before any write', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); const id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    await page.evaluate(() => document.querySelector('textarea').addEventListener('focus', e => { e.target.value = 'Restored on focus'; }));
    assert.equal((await run(commitComposer, 'Must not replace', selectors, id)).code, 'NONEMPTY_COMPOSER');
    assert.equal(await value(), 'Restored on focus');
  });
  await check('rich editor fallback preserves an attachment restored during insertion', async () => {
    await reset('<div id="chat-composer" contenteditable="true" style="min-height:40px"></div>');
    const id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    await page.evaluate(() => {
      document.execCommand = () => {
        const attachment = document.createElement('span');
        attachment.setAttribute('data-attachment', '');
        document.querySelector('#chat-composer').append(attachment);
        return false;
      };
    });
    assert.equal((await run(commitComposer, 'Must not replace', selectors, id)).code, 'NONEMPTY_COMPOSER');
    assert.equal(await page.locator('#chat-composer').innerHTML(), '<span data-attachment=""></span>');
  });
  await check('replaced or newly ambiguous composer fails closed', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); let id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    await page.evaluate(() => { const box = document.querySelector('textarea'); box.replaceWith(box.cloneNode()); });
    assert.equal((await run(commitComposer, 'No replacement', selectors, id)).ok, false); assert.equal(await value(), '');
    await reset('<textarea class="composer"></textarea>'); id = token();
    assert.equal((await run(prepareComposer, ['.composer'], id)).code, 'READY');
    await page.evaluate(() => document.body.append(document.querySelector('textarea').cloneNode()));
    assert.equal((await run(commitComposer, 'No replacement', ['.composer'], id)).code, 'AMBIGUOUS_COMPOSER');
    assert.deepEqual(await page.locator('textarea').evaluateAll(nodes => nodes.map(n => n.value)), ['', '']);
  });
  await check('full-text validation rejects truncation and delayed framework reset', async () => {
    for (const delay of [0, 50]) {
      await reset('<textarea id="chat-composer"></textarea>'); const id = token();
      assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
      await page.evaluate(ms => document.querySelector('textarea').addEventListener('input', e => {
        const truncate = () => { e.target.value = e.target.value.slice(0, 40); };
        if (ms) setTimeout(truncate, ms); else truncate();
      }), delay);
      const text = 'Same first forty characters must not imply success. Remaining content is required.';
      assert.equal((await run(commitComposer, text, selectors, id)).code, 'NOT_ACCEPTED');
      assert.equal(await value(), text.slice(0, 40), 'Failure does not erase site/user content');
    }
  });
  await check('cancellation during settled verification does not erase inserted text or return FILLED', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); const id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    const pending = run(commitComposer, 'Awaiting user review', selectors, id);
    await page.waitForFunction(() => globalThis[Symbol.for('promptWizard.composerPrefill.v1')]?.active?.phase === 'verifying');
    await run(cancelComposer, id); assert.equal((await pending).code, 'CANCELLED');
    assert.equal(await value(), 'Awaiting user review');
  });
  await check('navigation retires prepared operation; oversized input and changed selectors do not write', async () => {
    await reset('<textarea id="chat-composer"></textarea>'); let id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    await page.evaluate(() => { location.hash = 'changed'; });
    assert.equal((await run(commitComposer, 'No navigation write', selectors, id)).ok, false); assert.equal(await value(), '');
    await reset('<textarea id="chat-composer"></textarea>'); id = token();
    assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    assert.equal((await run(commitComposer, 'x'.repeat(30001), selectors, id)).code, 'INVALID_REQUEST'); assert.equal(await value(), '');
    id = token(); assert.equal((await run(prepareComposer, selectors, id)).code, 'READY');
    assert.equal((await run(commitComposer, 'No broad fallback', ['textarea'], id)).code, 'INVALID_REQUEST'); assert.equal(await value(), '');
  });
  const adapterFixtures = {
    chatgpt: ['<textarea id="prompt-textarea" data-testid="prompt-textarea"></textarea>', '<div id="prompt-textarea" data-testid="prompt-textarea" contenteditable="true" style="min-height:40px"><p><br></p></div>'],
    claude: ['<div class="ProseMirror" data-placeholder="Write your prompt" contenteditable="true" role="textbox" style="min-height:40px"><p><br></p></div>'],
    gemini: ['<rich-textarea><div class="ql-editor" contenteditable="true" role="textbox" style="min-height:40px"><p><br></p></div></rich-textarea>'],
    copilot: ['<textarea id="userInput" data-testid="composer-input"></textarea>'],
    perplexity: ['<textarea id="ask-input"></textarea>', '<div id="ask-input" contenteditable="true" style="min-height:40px"><p><br></p></div>'],
    deepseek: ['<textarea id="chat-input" data-testid="chat-input"></textarea>'],
    qwen: ['<div data-testid="chat-input"><textarea id="chat-input" data-testid="chat-input"></textarea></div>'],
    grok: ['<textarea aria-label="Ask Grok anything" placeholder="Ask anything"></textarea>', '<div class="ProseMirror" contenteditable="true" role="textbox" style="min-height:40px"><p><br></p></div>']
  };
  assert.deepEqual(CHAT_DESTINATIONS.map(site => site.id).sort(), Object.keys(adapterFixtures).sort());
  for (const site of CHAT_DESTINATIONS) {
    await check(`${site.label} adapter recognizes its explicit composer shapes and ignores unrelated editable fields`, async () => {
      const covered = new Set();
      for (const html of adapterFixtures[site.id]) {
        await reset('<textarea id="unrelated-search">Keep this private search</textarea><div contenteditable="true">Unrelated draft</div>' + html);
        const matches = await page.evaluate(list => list.map(selector => document.querySelector(selector) !== null), site.composerSelectors);
        matches.forEach((matches, index) => { if (matches) covered.add(site.composerSelectors[index]); });
        const id = token(), text = `Synthetic ${site.label} prompt.\nEvery line is required.`;
        assert.equal((await run(prepareComposer, site.composerSelectors, id)).code, 'READY');
        assert.equal((await run(commitComposer, text, site.composerSelectors, id)).code, 'FILLED');
        assert.equal(await page.locator('#unrelated-search').inputValue(), 'Keep this private search');
        assert.equal(await page.locator('div[contenteditable]').first().innerText(), 'Unrelated draft');
      }
      assert.deepEqual([...covered].sort(), [...site.composerSelectors].sort(), `${site.label}: every declared selector has a fixture shape`);
      await reset('<textarea id="unrelated-search"></textarea><div contenteditable="true">Unrelated draft</div>');
      assert.equal((await run(prepareComposer, site.composerSelectors, token(), 20)).code, 'NO_COMPOSER');
    });
  }
  console.log(`Completed ${passed} protected autofill fixture checks. No live chat sites or model/API services used.`);
} finally { await browser.close(); }
