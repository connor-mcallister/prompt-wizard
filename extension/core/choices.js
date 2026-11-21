import { TASKS } from './review.js';

// A project UI budget, not a claim about a universal short-term-memory limit.
export const MAX_VISIBLE_CHOICES = 7;

const groups = [
  { id: 'code', label: 'Code', taskIds: ['debugging', 'coding', 'explain_code'] },
  { id: 'writing', label: 'Writing & summaries', taskIds: ['writing', 'summarization'] },
  { id: 'prompts', label: 'Prompts', taskIds: ['prompt_drafting'] },
  { id: 'reasoning', label: 'Reasoning & data', taskIds: ['reasoning', 'data_analysis'] },
  { id: 'research', label: 'Research', taskIds: ['research'] },
  { id: 'design', label: 'Design', taskIds: ['design'] },
  { id: 'other', label: 'Browser, agents & other', taskIds: ['browser', 'agentic', 'general'] },
];

export const TASK_GROUPS = Object.freeze(groups.map(group => Object.freeze({
  ...group, taskIds: Object.freeze([...group.taskIds]),
})));

/** Unknown IDs return null instead of silently changing the interpretation. */
export function groupForTask(taskId) {
  return TASK_GROUPS.find(group => group.taskIds.includes(taskId)) ?? null;
}

/** Return canonical task records in a small group; evidence IDs are unchanged. */
export function tasksForGroup(groupId) {
  const ids = TASK_GROUPS.find(group => group.id === groupId)?.taskIds ?? [];
  return ids.map(id => TASKS.find(task => task.id === id)).filter(Boolean);
}

/** Keep a known task when switching UI state; otherwise use the group's first. */
export function initialTaskForGroup(groupId, preferredTaskId = null) {
  const tasks = tasksForGroup(groupId);
  return tasks.find(task => task.id === preferredTaskId) ?? tasks[0] ?? null;
}

/**
 * Six saved presets leave one UI option for Neutral settings. Paging is only
 * navigation: it never selects a preset, edits settings or mutates the library.
 * When page is omitted, show the page containing the active saved preset.
 */
export function pagePresets(presets, selectedId, page = undefined) {
  const library = Array.isArray(presets) ? presets : [];
  const pageSize = MAX_VISIBLE_CHOICES - 1;
  const pageCount = Math.max(1, Math.ceil(library.length / pageSize));
  const selectedIndex = library.findIndex(preset => preset?.id === selectedId);
  const preferredPage = selectedIndex < 0 ? 0 : Math.floor(selectedIndex / pageSize);
  const requestedPage = page === undefined ? preferredPage : Number.isFinite(page) ? Math.floor(page) : 0;
  const boundedPage = Math.max(0, Math.min(requestedPage, pageCount - 1));
  return {
    options: library.slice(boundedPage * pageSize, (boundedPage + 1) * pageSize).map(preset => ({ ...preset })),
    page: boundedPage,
    pageCount,
  };
}
