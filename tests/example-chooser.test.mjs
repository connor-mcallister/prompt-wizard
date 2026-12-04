import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { EXAMPLE_GROUPS } from '../extension/core/examples.js';

const source = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
function functionSource(name) {
  const result = source.match(new RegExp(`^function ${name}\\([^]*?^}`, 'm'));
  assert.ok(result, `Missing example controller ${name}`); return result[0];
}
class Element {
  constructor(document, tag = 'div') {
    this.document = document; this.tagName = tag.toUpperCase(); this.children = [];
    this.hidden = false; this._value = ''; this._text = ''; this.attributes = new Map(); this.events = new Map(); this.open = false;
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; this._text = ''; }
  set value(value) { this._value = String(value); }
  get value() { return this.tagName === 'SELECT' ? this.children.find(child => child.value === this._value)?.value ?? this.children[0]?.value ?? '' : this._value; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, fn) { const list = this.events.get(type) ?? []; list.push(fn); this.events.set(type, list); }
  async fire(type) { await Promise.all((this.events.get(type) ?? []).map(fn => fn({ target: this, currentTarget: this, type }))); }
  focus() { this.document.activeElement = this; }
  showModal() { assert.equal(this.open, false, 'Do not reopen a dialog that is already open'); this.open = true; }
  close() { this.open = false; }
}
function fixture({ replace = true } = {}) {
  const fields = new Map(), document = { activeElement: null }, loaded = [], statuses = [];
  const field = id => {
    if (!fields.has(id)) fields.set(id, new Element(document, id === 'example-category' ? 'select' : 'div'));
    return fields.get(id);
  };
  field('prompt').value = 'My own draft stays here until I choose to replace it.';
  let reviews = 0;
  const scope = {
    $: field, document, EXAMPLE_GROUPS, exampleChoice: null, returnExampleFocus: true,
    node: (tag, text) => { const element = new Element(document, tag); element.textContent = text ?? ''; return element; },
    Option: class extends Element { constructor(label, value) { super(document, 'option'); this.textContent = label; this.value = value; } },
    replaceSource: async value => {
      loaded.push(structuredClone(value));
      const accepted = typeof replace === 'function' ? await replace(value) : replace;
      if (accepted) field('prompt').value = value.prompt;
      return accepted;
    },
    status: text => statuses.push(text), runReview: () => { reviews++; },
  };
  const context = vm.createContext(scope);
  const start = source.indexOf("$('example').addEventListener('click'");
  const end = source.indexOf("for (const id of ['offerFormat'", start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(['renderExampleChoices', 'setExamplePreview', 'selectExample'].map(functionSource).join('\n') + '\n' + source.slice(start, end), context);
  return { field, context, loaded, statuses, document, reviews: () => reviews,
    open: () => field('example').fire('click'),
    close: async () => { await field('close-examples').fire('click'); await field('examples-dialog').fire('close'); },
  };
}

test('the actual example chooser starts with purpose and practice guidance while raw prompt preview stays hidden', async () => {
  const f = fixture(); await f.open();
  assert.equal(f.field('example-category').children.length, 7);
  assert.equal(f.field('example-choices').children.length, 3);
  assert.equal(f.context.exampleChoice.id, 'code-help-boundary');
  assert.equal(f.field('example-feature').textContent, EXAMPLE_GROUPS[0].examples[0].feature);
  assert.equal(f.field('example-learning').textContent, EXAMPLE_GROUPS[0].examples[0].whatToTry);
  assert.equal(f.field('example-notice').textContent, EXAMPLE_GROUPS[0].examples[0].whatToNotice);
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview').textContent, '');
  assert.equal(f.field('example-preview-toggle').textContent, 'Show preview');
  assert.equal(f.field('example-preview-toggle').getAttribute('aria-expanded'), 'false');
  assert.equal(f.loaded.length, 0); assert.equal(f.reviews(), 0);
});

test('Show preview and Hide preview inspect the selected raw prompt without changing the current draft', async () => {
  const f = fixture(), original = f.field('prompt').value; await f.open();
  await f.field('example-preview-toggle').fire('click');
  assert.equal(f.field('example-preview').hidden, false);
  assert.equal(f.field('example-preview').textContent, f.context.exampleChoice.prompt);
  assert.equal(f.field('example-preview-toggle').textContent, 'Hide preview');
  assert.equal(f.field('example-preview-toggle').getAttribute('aria-expanded'), 'true');
  await f.field('example-preview-toggle').fire('click');
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview').textContent, '');
  assert.equal(f.field('prompt').value, original); assert.equal(f.loaded.length, 0); assert.equal(f.reviews(), 0);
});

test('changing example or category resets raw preview while updating the visible learning purpose', async () => {
  const f = fixture(); await f.open(); await f.field('example-preview-toggle').fire('click');
  await f.field('example-choices').children[2].fire('click');
  assert.equal(f.context.exampleChoice.id, 'code-conflicting-help');
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview-toggle').textContent, 'Show preview');
  assert.equal(f.field('example-choices').children[2].getAttribute('aria-pressed'), 'true');
  await f.field('example-preview-toggle').fire('click');
  f.field('example-category').value = 'design'; await f.field('example-category').fire('change');
  assert.equal(f.context.exampleChoice.id, 'design-open');
  assert.equal(f.field('example-feature').textContent, EXAMPLE_GROUPS.find(group => group.id === 'design').examples[0].feature);
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview').textContent, '');
});

test('reopening the chooser retains the selected practice but always starts with the preview closed', async () => {
  const f = fixture(); await f.open();
  f.field('example-category').value = 'research'; await f.field('example-category').fire('change');
  await f.field('example-choices').children[1].fire('click'); await f.field('example-preview-toggle').fire('click');
  await f.close(); await f.open();
  assert.equal(f.context.exampleChoice.id, 'research-bounded');
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview-toggle').getAttribute('aria-expanded'), 'false');
});

test('Use this example loads only its raw prompt and never its practice instructions or an automatic review', async () => {
  const f = fixture(); await f.open();
  const example = f.context.exampleChoice;
  await f.field('load-example').fire('click');
  assert.deepEqual(f.loaded, [{ prompt: example.prompt }]);
  assert.equal(f.field('prompt').value, example.prompt);
  assert.equal(f.field('examples-dialog').open, false);
  assert.equal(f.reviews(), 0);
  assert.match(f.statuses.at(-1), /Choose Review my prompt/);
  assert.ok(!f.field('prompt').value.includes(example.whatToTry));
});

test('cancelling source replacement reopens the chooser with preview hidden and leaves current work intact', async () => {
  const f = fixture({ replace: false }), original = f.field('prompt').value; await f.open();
  await f.field('example-preview-toggle').fire('click'); await f.field('load-example').fire('click');
  assert.equal(f.field('prompt').value, original); assert.equal(f.field('examples-dialog').open, true);
  assert.equal(f.field('example-preview').hidden, true); assert.equal(f.field('example-preview-toggle').textContent, 'Show preview');
  assert.equal(f.reviews(), 0); assert.equal(f.statuses.length, 0);
});

test('the preview toggle and guidance have named accessible markup and a hidden initial state', () => {
  assert.match(html, /id="example-preview-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="example-preview"/);
  assert.match(html, /id="example-preview"[^>]*hidden/);
  assert.match(html, /id="examples-dialog"[^>]*aria-describedby="examples-intro"/);
  assert.match(html, /id="example-choices"[^>]*role="group"[^>]*aria-label="Choose a practice example"/);
});
