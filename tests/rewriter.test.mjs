import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRewriteMessages, cleanRewrite, validateRewrite, requestRewrite } from '../extension/core/rewriter.js';
import { loadLocalGenerator, resetGeneratorForTests, WRITER_ASSETS } from '../extension/core/generator.js';

test('messages include rules, example and draft', () => {
  const m = buildRewriteMessages({ text: 'fix my code', taskLabel: 'debugging' });
  assert.equal(m[0].role, 'system'); assert.match(m.at(-1).content, /fix my code/); assert.match(m.at(-1).content, /debugging/);
});
test('cleanRewrite strips labels, fences and quotes', () => {
  assert.equal(cleanRewrite('Rewritten prompt: Help me.'), 'Help me.');
  assert.equal(cleanRewrite('```\nHelp me.\n```'), 'Help me.');
  assert.equal(cleanRewrite('"Help me."'), 'Help me.');
});
test('validate rejects empty, unchanged, dropped numbers and quotes', () => {
  assert.equal(validateRewrite('a b', '').ok, false);
  assert.equal(validateRewrite('Fix this', 'fix  this').ok, false);
  assert.equal(validateRewrite('Summarize in 3 bullets', 'Please summarize this clearly').ok, false);
  assert.equal(validateRewrite('Explain "KeyError" please', 'Please explain the error').ok, false);
  assert.equal(validateRewrite('Summarize in 3 bullets', 'Please summarize this in 3 bullet points.').ok, true);
});
test('validate rejects overlong output and lost hints-only limit', () => {
  assert.equal(validateRewrite('hi there', 'x'.repeat(2000)).ok, false);
  const r = validateRewrite('Hints only please, my python crashes', 'Please fix my python crash completely.');
  assert.equal(r.ok, false);
});
test('validate warns about added numbers', () => {
  const r = validateRewrite('Write a poem', 'Write a poem of 12 lines about anything.');
  assert.equal(r.ok, true); assert.ok(r.warnings.some(w => /12/.test(w)));
});
test('requestRewrite proposal, rejection, failure, cancel', async () => {
  const ok = await requestRewrite({ text: 'my python script crashes with a keyerror', generate: async () => 'Prompt: My Python script crashes with a KeyError. Please help me find the cause.' });
  assert.equal(ok.status, 'proposal'); assert.match(ok.text, /^My Python/);
  assert.equal((await requestRewrite({ text: 'x y', generate: async () => '' })).status, 'rejected');
  const failed = await requestRewrite({ text: 'x y', generate: async () => { throw new Error('boom'); } });
  assert.equal(failed.status, 'failed'); assert.doesNotMatch(failed.message, /boom/);
  const c = new AbortController(); c.abort();
  assert.equal((await requestRewrite({ text: 'x y', signal: c.signal, generate: async () => 'z' })).status, 'cancelled');
  assert.equal((await requestRewrite({ text: '  ', generate: async () => 'z' })).status, 'failed');
});
test('generator reports missing files without throwing', async () => {
  resetGeneratorForTests();
  const r = await loadLocalGenerator({ fetchImpl: async () => ({ ok: false }) });
  assert.equal(r.ok, false); assert.equal(r.code, 'WRITER_NOT_INSTALLED'); assert.ok(WRITER_ASSETS.length > 5);
  resetGeneratorForTests();
  const r2 = await loadLocalGenerator({ fetchImpl: async () => ({ ok: true }), importImpl: async () => { throw new Error('nope'); } });
  assert.equal(r2.code, 'WRITER_LOAD_FAILED');
});
