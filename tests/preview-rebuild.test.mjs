import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPreviewChanges, PreviewRebuildGuard } from '../extension/core/preview-rebuild.js';

const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const candidate = text => ({ text, record: { text: 'Generated preview' } });

test('only exact post-generation changes need protection, including a deliberately emptied preview', () => {
  assert.equal(hasPreviewChanges(null), false);
  assert.equal(hasPreviewChanges(candidate('Generated preview')), false);
  assert.equal(hasPreviewChanges(candidate('Generated preview\n')), true);
  assert.equal(hasPreviewChanges(candidate('')), true);
  assert.equal(hasPreviewChanges(candidate('Manually edited')), true);
});

test('one pending approval deduplicates requests and cancellation does not call a rebuild', async () => {
  const value = candidate('Edited preview'), gate = deferred(); let questions = 0, builds = 0, cancelled = 0;
  const guard = new PreviewRebuildGuard({ getCandidate: () => value, confirm: () => { questions++; return gate.promise; } });
  assert.equal(guard.intercept(() => builds++, { onCancel: () => cancelled++ }), true);
  assert.equal(guard.intercept(() => builds++), true);
  assert.equal(questions, 1); gate.resolve(null); await guard.whenSettled();
  assert.equal(builds, 0); assert.equal(cancelled, 1); assert.equal(value.text, 'Edited preview');
});

test('approval is bound to the same preview identity and exact current text', async () => {
  for (const invalidate of [value => null, value => candidate(value.text), value => { value.text += ' changed while waiting'; return value; }]) {
    let current = candidate('Edited preview'); const gate = deferred(); let stale = 0, builds = 0;
    const guard = new PreviewRebuildGuard({ getCandidate: () => current, confirm: () => gate.promise, onInvalidated: () => stale++ });
    guard.intercept(() => builds++); current = invalidate(current); gate.resolve(true); await guard.whenSettled();
    assert.equal(builds, 0); assert.equal(stale, 1);
  }
});

test('approved previews are passed to the continuation; unchanged previews bypass confirmation', async () => {
  let current = candidate('Generated preview'), questions = 0, approval;
  const guard = new PreviewRebuildGuard({ getCandidate: () => current, confirm: () => { questions++; return true; } });
  assert.equal(guard.intercept(value => { approval = value; }), false); assert.equal(questions, 0);
  current.text = 'Edited preview'; const original = current;
  assert.equal(guard.intercept(value => { approval = value; }), true); await guard.whenSettled();
  assert.equal(approval, original); assert.equal(questions, 1);
});

test('failed confirmation preserves the preview and allows a later deliberate retry', async () => {
  const value = candidate('Edited preview'); let errors = 0, builds = 0, reject = true;
  const guard = new PreviewRebuildGuard({ getCandidate: () => value, confirm: () => reject ? Promise.reject(new Error('fixture failure')) : true, onError: () => errors++ });
  guard.intercept(() => builds++); await guard.whenSettled();
  assert.equal(errors, 1); assert.equal(builds, 0); assert.equal(value.text, 'Edited preview');
  reject = false; guard.intercept(() => builds++); await guard.whenSettled(); assert.equal(builds, 1);
});
