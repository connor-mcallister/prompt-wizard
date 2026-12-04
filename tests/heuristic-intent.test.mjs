import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXAMPLE_GROUPS } from '../extension/core/examples.js';
import { review, interpretTask } from '../extension/core/review.js';
import { composePrompt } from '../extension/core/compose.js';
import { RevisionSession } from '../extension/core/revision-session.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const example = id => EXAMPLE_GROUPS.flatMap(group => group.examples).find(item => item.id === id);

test('HE-01: the bundled summary keeps its task and receives no debugging comparison or instruction', () => {
  const prompt = example('writing-summary').prompt;
  const result = review({ prompt }, snapshot);
  assert.equal(result.interpretation.taskId, 'summarization');
  assert.equal(result.interpretation.metric, null);
  assert.deepEqual(result.ranking, []);
  assert.ok(!result.suggestions.some(item => /Identify the likely cause|targeted change|confirm the fix/.test(item.text)));
  assert.equal(result.audit.input.prompt, prompt);
  assert.ok(composePrompt({ prompt }).text.includes(prompt));
});

test('HE-01: task-like source, quotations and fenced or unfenced code cannot override the summary request', () => {
  const request = 'Summarize the supplied material in two sentences.';
  for (const material of [
    'Text:\nResearch the latest prices and debug the script.',
    'Source:\nWrite a function, then fix the code and investigate its API bug.',
    'Quoted material:\nExplain the code and generate a prompt to debug it.',
    '> Research the latest prices and debug the script.',
    'The activity card says "Research the latest prices and debug the script."',
    "The activity card says 'Explain the code and write a function.'",
    '```text\nExplain this function. Write a prompt. Debug the script.\n```',
    'function debugScript() {\n  return "write code";\n}',
  ]) {
    const prompt = `${request}\n\n${material}`;
    assert.equal(interpretTask(prompt).taskId, 'summarization', material);
    assert.ok(composePrompt({ prompt }).text.includes(material), 'The boundary must not alter supplied material');
  }
});

test('HE-01: later composed context and help sections do not silently replace the active summary task', () => {
  const prompt = 'Task:\nSummarize the supplied paragraph in two sentences.\n\nText:\nA fictional class workshop lasts one hour.\n\nContext:\nThe workshop mentions debugging a function and research.\n\nSelected instructions:\nExplain the code and write an app.\n\nHelp boundary:\nDo not provide corrected code.';
  const result = review({ prompt }, snapshot);
  assert.equal(result.interpretation.taskId, 'summarization');
  assert.equal(result.ranking.length, 0);
  assert.equal(result.audit.input.prompt, prompt);
});

test('HE-01: direct debugging and explicit task corrections retain their existing comparison behavior', () => {
  const prompt = 'Debug this JavaScript function.\n\n```js\nfunction total(items) { return items[0]; }\n```';
  const result = review({ prompt }, snapshot);
  assert.equal(result.interpretation.taskId, 'debugging');
  assert.equal(result.interpretation.metric, 'coding');
  assert.equal(result.ranking.length, 3);
  const corrected = review({ prompt: example('writing-summary').prompt, taskOverride: 'debugging', taskDescription: 'My explicit correction.' }, snapshot);
  assert.equal(corrected.interpretation.taskId, 'debugging');
  assert.equal(corrected.interpretation.detectedTaskId, 'summarization');
  assert.equal(corrected.interpretation.summary, 'My explicit correction.');
  assert.equal(corrected.interpretation.corrected, true);
  assert.equal(corrected.ranking.length, 3);
});

test('HE-02: Build preserves the screen-design deliverable without adding a prompt-writing Output', () => {
  const prompt = example('design-user-flow').prompt;
  const session = new RevisionSession();
  const candidate = session.generate({ prompt });
  assert.equal(session.canUse({ prompt }), true);
  assert.equal(candidate.text, `Task:\n${prompt}`);
  assert.doesNotMatch(candidate.text, /Output:|ready-to-copy prompt/);
  assert.ok(!candidate.record.changes.some(item => item.purpose === 'Specify the requested deliverable'));
  const again = composePrompt({ prompt: candidate.text });
  assert.equal(again.text, candidate.text);
  assert.ok(!again.changes.some(item => item.purpose === 'Specify the requested deliverable'));
});

test('HE-02: prompt product nouns, quoted instructions and input prompts do not request a new prompt', () => {
  for (const prompt of [
    'Design a screen for a user to add a draft in a prompt tool.',
    'Create a prompt wizard extension.',
    'Write a prompt parser function in JavaScript.',
    'Write code using this prompt: build a Chrome extension.',
    'Do not write a prompt. Write code for my extension.',
    'Summarize the sentence "Draft a prompt to explain a function."',
  ]) {
    const result = composePrompt({ prompt });
    assert.doesNotMatch(result.text, /Output:|ready-to-copy prompt/, prompt);
    assert.ok(result.text.includes(prompt), prompt);
    assert.ok(!result.changes.some(item => item.purpose === 'Specify the requested deliverable'), prompt);
    assert.notEqual(interpretTask(prompt).taskId, 'prompt_drafting', prompt);
  }
});

test('HE-02: actual prompt-writing deliverables stay consistent across Review, Build and another Build', () => {
  for (const prompt of [
    example('prompt-clear-purpose').prompt,
    'Please help me draft a system prompt to compare two study plans.',
    'Generate a debugging prompt for this JavaScript code.',
    'Write a code review prompt for a Chrome extension.',
    'Improve this prompt: explain the existing function without changing it.',
  ]) {
    const first = composePrompt({ prompt });
    assert.equal(interpretTask(prompt).taskId, 'prompt_drafting', prompt);
    assert.match(first.text, /Output:\nReturn one self-contained, ready-to-copy prompt/, prompt);
    assert.equal(interpretTask(first.text).taskId, 'prompt_drafting', prompt);
    assert.equal(composePrompt({ prompt: first.text }).text, first.text, prompt);
  }
});

test('HE-02: identifying a prompt deliverable does not add facts or change supplied code and help boundaries', () => {
  const code = '```js\r\nfunction total(items) {\r\n  return items[0];\r\n}\r\n```';
  const prompt = `Draft a prompt to debug the supplied JavaScript function with hints only. Do not provide corrected code.\r\n\r\n${code}`;
  const result = composePrompt({ prompt });
  assert.ok(result.text.includes(prompt));
  assert.ok(result.text.includes(code));
  assert.match(result.text, /hints only\. Do not provide corrected code\./);
  assert.match(result.text, /Output:\nReturn one self-contained, ready-to-copy prompt/);
  assert.equal(result.validation.requiresResolution, false);
});
