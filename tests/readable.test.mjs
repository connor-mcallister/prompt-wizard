import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSection, renderSections } from '../extension/ui/readable.js';

class FakeElement {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.className = ''; this._text = ''; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(node => node.textContent).join(''); }
  set innerHTML(_) { throw new Error('Explanation markup must never be interpreted as HTML.'); }
}
const documentRef = { createElement: tag => new FakeElement(tag) };
const nodes = (node, tag) => [node, ...node.children.flatMap(child => nodes(child, tag))].filter(item => item.tagName === tag.toUpperCase());

test('explanations render semantic headings, facts and nested prose without machine formatting', () => {
  const root = renderSection({ title: 'Why this option appears', paragraphs: ['It has a matching coding result.'],
    facts: [{ label: 'Published score', value: 0 }, { label: 'Available in your account', value: false }],
    items: ['The source date remains important.'], sections: [{ title: 'What this does not tell us', paragraphs: ['Whether the next reply respects hints-only help.'] }],
  }, documentRef);
  assert.equal(root.tagName, 'SECTION');
  assert.equal(nodes(root, 'h4')[0].textContent, 'Why this option appears');
  assert.equal(nodes(root, 'h5')[0].textContent, 'What this does not tell us');
  assert.deepEqual(nodes(root, 'dt').map(n => n.textContent), ['Published score', 'Available in your account']);
  assert.deepEqual(nodes(root, 'dd').map(n => n.textContent), ['0', 'No']);
  assert.equal(nodes(root, 'li')[0].textContent, 'The source date remains important.');
});

test('malicious-looking text stays literal and object values cannot become JSON or object dumps', () => {
  const markup = '<img src=x onerror="steal()">';
  const root = renderSection({ title: markup, paragraphs: [markup], facts: [{ label: 'Detail', value: { secret: markup } }], items: [{ dangerous: true }] }, documentRef);
  assert.ok(root.textContent.includes(markup));
  assert.equal(nodes(root, 'img').length, 0);
  assert.equal(nodes(root, 'dd')[0].textContent, 'Not recorded');
  assert.equal(nodes(root, 'li')[0].textContent, 'Not recorded');
  assert.ok(!root.textContent.includes('[object Object]'));
  assert.ok(!root.textContent.includes('secret'));
});

test('only absolute HTTP and HTTPS source links are rendered with separate-tab protections', () => {
  for (const url of ['javascript:steal()', 'data:text/html,boom', 'file:///private', '//example.com/source', '/source', { url: 'https://example.com' }]) {
    assert.equal(nodes(renderSection({ url }, documentRef), 'a').length, 0);
  }
  for (const url of ['https://example.com/source', 'http://example.com/reference']) {
    const link = nodes(renderSection({ url }, documentRef), 'a')[0];
    assert.equal(link.attributes.href, url);
    assert.equal(link.attributes.target, '_blank');
    assert.equal(link.attributes.rel, 'noopener noreferrer');
    assert.equal(link.textContent, 'Open source reference');
  }
});

test('table columns align with values, preserve zero and show absent values in plain language', () => {
  const root = renderSection({ table: { columns: ['Option', 'Result'], rows: [['A', 0], ['B'], ['C', { raw: 99 }], ['D', 50, 'Ignored unlabeled value']] } }, documentRef);
  assert.equal(nodes(root, 'table').length, 1);
  assert.ok(root.children.some(n => n.className === 'readable-table'));
  assert.deepEqual(nodes(root, 'th').map(n => n.attributes.scope), ['col', 'col']);
  assert.deepEqual(nodes(root, 'td').map(n => n.textContent), ['A', '0', 'B', 'Not recorded', 'C', 'Not recorded', 'D', '50']);
  assert.ok(!root.textContent.includes('Ignored unlabeled value'));
});

test('source locators use familiar labels and empty sections stay usable', () => {
  const root = renderSection({ locator: { file: 'Reference.xlsx', sheet: 'LiveBench', range: 'B49:I49', table: 'internal_machine_table' } }, documentRef);
  assert.equal(root.textContent, 'File: Reference.xlsx · Sheet: LiveBench · Cells: B49:I49');
  assert.ok(!root.textContent.includes('internal_machine_table'));
  assert.equal(renderSections([], documentRef).children.length, 0);
  assert.equal(renderSection(null, documentRef).textContent, '');
  const emptyTable = renderSection({ table: { columns: ['Option'], rows: [] } }, documentRef);
  assert.ok(emptyTable.textContent.includes('No entries for this review.'));
  assert.equal(nodes(renderSection({ table: { columns: [], rows: [['unlabeled']] } }, documentRef), 'table').length, 0);
  assert.throws(() => renderSection({}, null), /document is required/);
});
