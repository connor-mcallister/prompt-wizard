import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRewriteMessages, cleanRewrite, validateRewrite, requestRewrite, MAX_REWRITE_INPUT_CHARS } from '../extension/core/rewriter.js';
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

test('rewrites preserve exact code inside backtick and tilde fences', () => {
  for (const fence of ['```', '~~~~']) {
    const original = `Help me understand this code.\n${fence}js\nconst answer = 5;\nconsole.log(answer);\n${fence}`;
    assert.equal(validateRewrite(original, original.replace('understand this code', 'trace what this code does')).ok, true);
    assert.equal(validateRewrite(original, original.replaceAll('answer', 'changed')).ok, false);
    assert.equal(validateRewrite(original, original.replace('const answer = 5;', 'const answer=5;')).ok, false);
    assert.equal(validateRewrite(original, original.replace(`\n${fence}`, '')).ok, false);
  }
  assert.equal(validateRewrite('Explain this example.', 'Please explain this example.\n```js\nsolve();\n```').ok, false);
});

test('numeric limits retain their direction, inclusivity and exact quantity', () => {
  const pairs = [
    ['Keep it under 100 words.', 'Please keep it over 100 words.'],
    ['Keep it under 100 words.', 'Please keep it at most 100 words.'],
    ['Use at most 3 options.', 'Please use at least 3 options.'],
    ['Use exactly 3 bullet points.', 'Please use at most 3 bullet points.'],
    ['Use under 100 words and over 5 examples.', 'Please use over 100 words and under 5 examples.'],
    ['Keep it below -5 percent.', 'Please keep it above -5 percent.'],
    ['Keep the budget under $100.', 'Please keep the budget over $100.'],
    ['Keep it under 100 words.', 'Please do not keep it under 100 words.'],
  ];
  for (const [original, rewritten] of pairs) assert.equal(validateRewrite(original, rewritten).ok, false, `${original} -> ${rewritten}`);
  assert.equal(validateRewrite('Keep it under 100 words.', 'Please use fewer than 100 words.').ok, true);
  assert.equal(validateRewrite('Keep it at most 100 words.', 'Please use 100 words or less.').ok, true);
  assert.equal(validateRewrite('Use exactly 3 bullet points.', 'Please use 3 bullets.').ok, true);
  assert.equal(validateRewrite('Keep the budget at most $100.', 'Please keep the budget at most 100 dollars.').ok, true);
});

test('ranges and repeated quantities cannot disappear or be reassigned', () => {
  assert.equal(validateRewrite('Keep it between 100 and 500 words.', 'Please keep it between 500 and 100 words.').ok, false);
  assert.equal(validateRewrite('Keep it between 100 and 500 words.', 'Please write 100 words and list 500 examples.').ok, false);
  assert.equal(validateRewrite('Keep it between 100 and 500 words.', 'Please write 100–500 words.').ok, true);
  assert.equal(validateRewrite('Spend between $100 and $500.', 'Please spend between $500 and $100.').ok, false);
  assert.equal(validateRewrite('Spend between $100 and $500.', 'Please spend $100–$500.').ok, true);
  assert.equal(validateRewrite('Use 3 sources and 3 examples.', 'Please use 3 sources and some examples.').ok, false);
  assert.equal(validateRewrite('Use 3 sources and 5 examples.', 'Please use 5 sources and 3 examples.').ok, false);
  assert.equal(validateRewrite('Use 3 sources and 3 examples.', 'Please include 3 examples and 3 sources.').ok, true);
  assert.equal(validateRewrite('Keep "X" and `KeyError` exactly.', 'Please keep "X" and `keyerror` exactly.').ok, false);
});

test('long previews are refused in full before invoking the generator', async () => {
  const source = 'x'.repeat(MAX_REWRITE_INPUT_CHARS + 1);
  let called = false;
  const result = await requestRewrite({ text: source, generate: async () => { called = true; return 'shortened'; } });
  assert.equal(result.status, 'rejected'); assert.match(result.message, /2,400 characters/);
  assert.equal(called, false);
  assert.throws(() => buildRewriteMessages({ text: source }), /2,400 characters/);
  const boundary = 'x'.repeat(MAX_REWRITE_INPUT_CHARS);
  assert.ok(buildRewriteMessages({ text: boundary }).at(-1).content.endsWith(boundary));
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
