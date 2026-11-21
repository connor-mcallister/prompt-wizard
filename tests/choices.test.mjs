import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS } from '../extension/core/review.js';
import { TASK_GROUPS, MAX_VISIBLE_CHOICES, groupForTask, tasksForGroup, initialTaskForGroup, pagePresets } from '../extension/core/choices.js';

test('task correction presents at most seven groups and small specific-task menus', () => {
  assert.ok(TASK_GROUPS.length <= MAX_VISIBLE_CHOICES);
  assert.equal(new Set(TASK_GROUPS.map(group => group.id)).size, TASK_GROUPS.length);
  for (const group of TASK_GROUPS) {
    assert.ok(group.taskIds.length > 0);
    assert.ok(group.taskIds.length <= 5);
    assert.equal(tasksForGroup(group.id).length, group.taskIds.length);
  }
});

test('every backend task stays reachable exactly once without changing metric identity', () => {
  const reachable = TASK_GROUPS.flatMap(group => tasksForGroup(group.id));
  assert.equal(reachable.length, TASKS.length);
  assert.equal(new Set(reachable.map(task => task.id)).size, TASKS.length);
  assert.deepEqual(reachable.map(task => task.id).sort(), TASKS.map(task => task.id).sort());
  for (const task of TASKS) {
    const group = groupForTask(task.id);
    assert.ok(group, task.id);
    assert.equal(initialTaskForGroup(group.id, task.id), task);
    assert.equal(tasksForGroup(group.id).find(item => item.id === task.id)?.metric, task.metric);
  }
});

test('correction state preserves the detected task within a group and handles unknown IDs explicitly', () => {
  assert.equal(initialTaskForGroup('code', 'explain_code').id, 'explain_code');
  assert.equal(initialTaskForGroup('code', 'writing').id, 'debugging');
  assert.equal(groupForTask('unrecognized-task'), null);
  assert.deepEqual(tasksForGroup('unrecognized-group'), []);
  assert.equal(initialTaskForGroup('unrecognized-group', 'debugging'), null);
  const visible = tasksForGroup('code');
  visible.pop();
  assert.equal(tasksForGroup('code').length, 3);
});

test('a twenty-preset library remains fully reachable with no more than seven choices including Neutral', () => {
  const library = Array.from({ length: 20 }, (_, i) => ({ id: `preset-${i}`, name: `Preset ${i}`, settings: { offerContext: i % 2 === 0 } }));
  const original = structuredClone(library);
  const first = pagePresets(library, 'preset-17');
  assert.equal(first.page, 2);
  assert.equal(first.pageCount, 4);
  assert.ok(first.options.some(preset => preset.id === 'preset-17'));
  const reached = [];
  for (let page = 0; page < first.pageCount; page++) {
    const visible = pagePresets(library, 'preset-17', page);
    assert.equal(visible.page, page);
    assert.ok(visible.options.length + 1 <= MAX_VISIBLE_CHOICES);
    reached.push(...visible.options.map(preset => preset.id));
  }
  assert.deepEqual(reached, library.map(preset => preset.id));
  assert.deepEqual(library, original);
  assert.equal(pagePresets(library, 'preset-17').page, 2, 'Page navigation does not change the active preset');
});

test('preset paging bounds requested pages and leaves empty or neutral libraries usable', () => {
  const library = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: `Preset ${i}` }));
  assert.equal(pagePresets(library, '7', -9).page, 0);
  assert.equal(pagePresets(library, '7', 90).page, 1);
  assert.equal(pagePresets(library, '', 1.9).page, 1);
  assert.equal(pagePresets(library, 'unknown').page, 0);
  assert.deepEqual(pagePresets([], ''), { options: [], page: 0, pageCount: 1 });
  assert.deepEqual(pagePresets(null, ''), { options: [], page: 0, pageCount: 1 });
  assert.equal(pagePresets(library, '7', Number.NaN).page, 0);
});
