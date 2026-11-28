import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MAX_VISIBLE_CHOICES } from '../extension/core/choices.js';

const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
const script = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
const apiScript = await readFile(new URL('../extension/ui/api-assistance.js', import.meta.url), 'utf8');
const tourScript = await readFile(new URL('../extension/ui/tutorial.js', import.meta.url), 'utf8');

function openingTag(id) {
  const tag = html.match(new RegExp(`<[^/!][^>]*\\bid="${id}"[^>]*>`))?.[0];
  assert.ok(tag, `Missing element ${id}`);
  return tag;
}

test('refactored interface retains unique controls and resolves literal event/render bindings', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs can target the wrong control');
  const bindings = [...script.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(bindings)].filter(id => !ids.includes(id)), [], 'Missing controls would stop initialization or actions');
  const apiBindings = [...apiScript.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]);
  for (const stage of ['interpret', 'suggest', 'rewrite']) for (const field of ['connection', 'model']) apiBindings.push(`api-${stage}-${field}`);
  assert.deepEqual([...new Set(apiBindings)].filter(id => !ids.includes(id)), [], 'Missing API controls would stop connection or preview actions');
  const tourBindings = [...tourScript.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]);
  assert.deepEqual([...new Set(tourBindings)].filter(id => !ids.includes(id)), [], 'Tour controls must exist before startup offers can run');
});

test('static choice menus respect the UI budget and markup nesting remains intact', () => {
  for (const match of html.matchAll(/<select\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
    assert.ok([...match[2].matchAll(/<option\b/g)].length <= MAX_VISIBLE_CHOICES, `${match[1]} exceeds the choice budget`);
  }
  const voids = new Set(['meta', 'link', 'input', 'br', 'hr', 'img', 'source', 'wbr']);
  const stack = [];
  for (const match of html.matchAll(/<(\/?)([a-z][\w:-]*)\b[^>]*>/gi)) {
    const tag = match[2].toLowerCase();
    if (voids.has(tag)) continue;
    if (match[1]) assert.equal(stack.pop(), tag, `Mismatched closing tag ${tag}`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, []);
});

test('ordinary breakdowns do not expose serialized data; developer data requires a separate opt-in', () => {
  const codeBlocks = [...html.matchAll(/<pre\b[^>]*id="([^"]+)"[^>]*>/g)].map(m => m[1]);
  assert.deepEqual(codeBlocks, ['technical-record']);
  const visibleJsonTargets = [...script.matchAll(/\$\('([^']+)'\)\.textContent\s*=\s*JSON\.stringify/g)].map(m => m[1]);
  assert.deepEqual(visibleJsonTargets, ['technical-record']);
  const developer = html.match(/<details\b[^>]*id="technical-details"[^>]*>/)?.[0];
  assert.ok(developer);
  assert.ok(!/\sopen(?:\s|=|>)/.test(developer), 'Developer details must start closed');
  assert.ok(script.includes("if (!$('technical-details').open)"), 'Closed developer view must not prepare a raw dump');
  assert.ok(!script.includes('objectView('));
});

test('review and revision results expose focus targets and explanations for unavailable actions', () => {
  for (const id of ['review-heading', 'revision-heading']) assert.match(html, new RegExp(`id="${id}" tabindex="-1"`));
  assert.match(html, /id="use-revision"[^>]*aria-describedby="revision-availability"/);
  assert.match(html, /id="copy-revision"[^>]*aria-describedby="revision-availability"/);
  assert.match(html, /id="revision-availability"[^>]*aria-live="polite"/);
});

// These checks protect markup and action wiring. They do not establish native
// validation, focus movement, screen-reader announcements or browser behavior.
test('the brand returns to the editable draft without navigating or clearing the session', () => {
  assert.match(openingTag('home-link'), /\bhref="#draft"/);
  const handler = script.match(/\$\('home-link'\)\.addEventListener\('click', event => \{([\s\S]*?)\}\);/)?.[1];
  assert.ok(handler, 'The local home link needs an explicit action');
  assert.match(handler, /event\.preventDefault\(\)/);
  assert.match(handler, /goTo\('draft', 'prompt'\)/);
  assert.doesNotMatch(handler, /\b(?:resetSession|changePrompt|location)\b/, 'Returning home must preserve the editable draft');
});

test('old comparisons have nearby warnings and a direct route to review the current draft', () => {
  for (const [section, warning, action] of [
    ['recommendations', 'models-stale', 'review-from-models'],
    ['evidence', 'evidence-stale', 'review-from-evidence'],
  ]) {
    const contents = html.match(new RegExp(`<section\\b[^>]*id="${section}"[^>]*>([\\s\\S]*?)</section>`))?.[1];
    assert.ok(contents, `Missing comparison section ${section}`);
    const notice = contents.match(new RegExp(`<div\\b[^>]*id="${warning}"[^>]*>([\\s\\S]*?)</div>`))?.[1];
    assert.ok(notice, `${section} needs its own stale-comparison notice`);
    assert.match(notice, /earlier Review/i);
    assert.match(notice, new RegExp(`<button\\b[^>]*id="${action}"`));
    assert.match(script, new RegExp(`\\$\\('${action}'\\)\\.addEventListener\\('click', runReview\\)`));
  }
  const refresh = script.match(/function refreshComparisonState\(\) \{([\s\S]*?)\r?\n\}/)?.[1];
  assert.ok(refresh, 'Comparison state must be refreshed separately from proposal availability');
  for (const id of ['stale', 'models-stale', 'evidence-stale']) assert.ok(refresh.includes(`'${id}'`), `${id} must follow comparison staleness`);
  assert.match(refresh, /comparisonSignature\(comparisonInputs\(\)\)/);
});

test('task labels and wizard undo explain their limited scope at the controls', () => {
  assert.match(openingTag('task-description'), /\baria-describedby="task-label-help"/);
  const help = html.match(/<p\b[^>]*id="task-label-help"[^>]*>([\s\S]*?)<\/p>/)?.[1];
  assert.ok(help);
  assert.match(help, /label only names the review/i);
  assert.match(help, /does not rewrite your prompt/i);
  assert.match(help, /goal or context fields/i);
  const original = html.match(/<section\b[^>]*id="original-controls"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(original);
  assert.match(original, /Undo last wizard change/);
  assert.match(original, /wizard action/i);
  assert.match(original, /For text you typed/i);
  assert.match(original, /Ctrl\+Z/);
});

test('preset dialogs have named context, required names and a validation-free cancel path', () => {
  assert.match(openingTag('preset-dialog'), /\baria-labelledby="dialog-title"/);
  assert.match(openingTag('preset-dialog'), /\baria-describedby="dialog-message"/);
  assert.match(openingTag('dialog-title'), /^<h2\b/);
  assert.match(openingTag('dialog-message'), /^<p\b/);
  assert.match(openingTag('dialog-form'), /\bmethod="dialog"/);
  assert.match(openingTag('dialog-cancel'), /\bformnovalidate(?:\s|>)/);
  assert.doesNotMatch(openingTag('dialog-confirm'), /\bformnovalidate\b/);
  assert.match(script, /\$\('dialog-name'\)\.required\s*=\s*withName/);
  const submit = script.match(/\$\('dialog-form'\)\.addEventListener\('submit', event => \{([\s\S]*?)\r?\n\}\);/)?.[1];
  assert.ok(submit, 'A whitespace-only name needs an inline validation path');
  assert.match(submit, /event\.submitter\?\.value === 'confirm'/);
  assert.match(submit, /!\$\('dialog-name'\)\.value\.trim\(\)/);
  assert.match(submit, /event\.preventDefault\(\)/);
  assert.match(submit, /\$\('dialog-name'\)\.reportValidity\(\)/);
});
