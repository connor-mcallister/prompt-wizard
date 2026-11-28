import test from 'node:test';
import assert from 'node:assert/strict';
import { TUTORIAL_STEPS, cleanTutorialPreference, tutorialPosition } from '../extension/core/tutorial.js';

test('the introductory tour stays short and explains the actual review/apply boundaries', () => {
  assert.equal(TUTORIAL_STEPS.length, 6);
  assert.equal(new Set(TUTORIAL_STEPS.map(step => step.id)).size, 6);
  for (const step of TUTORIAL_STEPS) {
    assert.ok(step.title.trim()); assert.ok(step.description.trim());
    assert.ok(Array.isArray(step.selectors) && step.selectors.length);
  }
  const text = TUTORIAL_STEPS.map(step => [step.title, step.description, step.futureDescription ?? ''].join(' ')).join(' ');
  assert.match(text, /draft/i); assert.match(text, /review/i); assert.match(text, /refine/i);
  assert.match(text, /preview/i); assert.match(text, /copy/i); assert.match(text, /optional/i);
  assert.match(text, /nothing is sent|does not send/i);
});

test('only versioned dismissal/completion preferences can be retained; prompt and account data are omitted', () => {
  const input = { schemaVersion: 1, dismissed: true, completed: false, prompt: 'An unsaved private draft', apiKey: 'fictional-private-key', events: ['opened'], lastSeen: 'unused' };
  const original = structuredClone(input);
  assert.deepEqual(cleanTutorialPreference(input), { schemaVersion: 1, dismissed: true, completed: false });
  assert.deepEqual(input, original);
  assert.deepEqual(cleanTutorialPreference({ schemaVersion: 1, dismissed: false, completed: true }), { schemaVersion: 1, dismissed: true, completed: true });
  for (const value of [undefined, null, false, 3, 'dismissed', {}, { schemaVersion: 2, dismissed: true, completed: true }]) {
    assert.deepEqual(cleanTutorialPreference(value), { schemaVersion: 1, dismissed: false, completed: false });
  }
  assert.deepEqual(cleanTutorialPreference({ schemaVersion: 1, dismissed: 'yes', completed: 1 }), { schemaVersion: 1, dismissed: false, completed: false });
});

test('coachmarks fit within ordinary and narrow viewports without altering target geometry', () => {
  for (const viewport of [
    { left: 0, top: 0, width: 1280, height: 800 },
    { left: 0, top: 0, width: 360, height: 640 },
    { left: 40, top: 70, width: 390, height: 650 },
  ]) {
    const target = { left: viewport.left + 20, top: viewport.top + 100, right: viewport.left + 280, bottom: viewport.top + 150, width: 260, height: 50 };
    const card = { width: Math.min(320, viewport.width - 32), height: 220 };
    const original = structuredClone({ viewport, target, card });
    const position = tutorialPosition(target, card, viewport);
    assert.ok(Number.isFinite(position.left) && Number.isFinite(position.top));
    assert.ok(position.left >= viewport.left && position.top >= viewport.top);
    assert.ok(position.left + card.width <= viewport.left + viewport.width);
    assert.ok(position.top + card.height <= viewport.top + viewport.height);
    assert.deepEqual({ viewport, target, card }, original);
  }
});

test('positioning chooses space on the other side when a bottom-edge control leaves no room below', () => {
  const target = { left: 600, right: 820, top: 720, bottom: 770, width: 220, height: 50 };
  const card = { width: 320, height: 200 };
  const position = tutorialPosition(target, card, { left: 0, top: 0, width: 1000, height: 800 });
  assert.ok(position.top + card.height <= target.top);
  assert.ok(position.left >= 0 && position.left + card.width <= 1000);
});
