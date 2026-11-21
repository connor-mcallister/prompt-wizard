import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePrompt, segmentsFor } from '../extension/core/analyze.js';
import { review } from '../extension/core/review.js';
import { explicitRequests } from '../extension/core/refine.js';

const profileIds = input => analyzePrompt(typeof input === 'string' ? { prompt: input } : input).taskDepth.profiles.map(profile => profile.id);
const request = prompt => explicitRequests({ prompt }, segmentsFor({ prompt }));

test('common direct technical verbs activate their intended task depth without requiring a rewrite', () => {
  const cases = [
    ['Troubleshoot my Java function.', 'debugging'],
    ['Diagnose the bug in this Python script.', 'debugging'],
    ['Refactor this Java function.', 'coding'],
    ['Change this Python function.', 'coding'],
    ['Extend the API with a new endpoint.', 'coding'],
    ['Develop an app for tracking appointments.', 'coding'],
    ['Visualize this sales dataset.', 'data_analysis'],
    ['Visualise the survey responses.', 'data_analysis'],
    ['Chart the sales data.', 'data_analysis'],
    ['Explore this dataset.', 'data_analysis'],
    ['Clean this CSV dataset.', 'data_analysis'],
    ['Examine the survey results.', 'data_analysis'],
    ['Mockup a dashboard for nurses.', 'design'],
    ['Mock up a website interface for nurses.', 'design'],
    ['Prototype a website interface.', 'design'],
    ['Sketch a landing page.', 'design'],
    ['Automate file renaming in the browser.', 'automation'],
  ];
  for (const [prompt, profile] of cases) {
    const result = review({ prompt });
    assert.ok(profileIds({ prompt }).includes(profile), prompt);
    assert.notEqual(result.analysis.readiness.status, 'clarify', prompt);
    assert.ok(!result.analysis.findings.some(finding => finding.id === 'task-clarity'), prompt);
  }
});

test('explicit assistance gerunds preserve the corresponding action rather than treating it as a topic', () => {
  const cases = [
    ['Help with troubleshooting my Java function.', 'debugging'],
    ['Help with refactoring this Python function.', 'coding'],
    ['Help with visualizing the sales dataset.', 'data_analysis'],
    ['Help with prototyping a dashboard.', 'design'],
    ['Help with automating file renaming.', 'automation'],
  ];
  for (const [prompt, profile] of cases) assert.ok(profileIds(prompt).includes(profile), prompt);
});

test('direct idea requests normalize to brainstorming while missing subjects remain open', () => {
  for (const prompt of ['Come up with ideas for testing our prompt wizard.', 'Think of ideas for a school fundraiser.', 'Please come up with three different approaches for testing our prompt wizard.']) {
    assert.equal(request(prompt)[0]?.verb.toLowerCase(), 'brainstorm', prompt);
    assert.ok(profileIds(prompt).includes('brainstorming'), prompt);
    assert.ok(!analyzePrompt({ prompt }).findings.some(finding => finding.id === 'task-clarity'), prompt);
  }
  assert.ok(analyzePrompt({ prompt: 'Come up with an idea.' }).findings.some(finding => finding.id === 'subject-clarity'));
  assert.ok(!profileIds('We are thinking of ideas for testing our prompt wizard.').includes('brainstorming'), 'A narrative sentence is not an imperative request');
});

test('explicit learning stays distinct from a simple knowledge explanation', () => {
  for (const prompt of ['Help me learn algebra.', 'Learn the basics of algebra.', 'Study algebra with me.', 'Tutor me in algebra.', 'Coach me through a geometry exercise.']) {
    assert.ok(profileIds(prompt).includes('learning'), prompt);
  }
  assert.equal(request('Help me learn algebra.')[0]?.verb, 'learn');
  assert.ok(!profileIds('Explain photosynthesis.').includes('learning'));
  assert.ok(!profileIds('Understand photosynthesis.').includes('learning'));
});

test('new action vocabulary in source, quotations or background does not become the current task', () => {
  for (const input of [
    { prompt: 'help', context: 'We troubleshoot Java functions and automate files in this project.' },
    { prompt: 'Help.\n\nContext:\nWe are prototyping a dashboard and cleaning a dataset.' },
    { prompt: 'Help.\n> Troubleshoot my Java function.\n"Clean this dataset."\n```js\nconst sample = "Automate file renaming";\n```' },
    { prompt: 'Summarize this passage.\nText: Refactor this Python function. Visualize this dataset. Tutor me in algebra.' },
  ]) {
    const profiles = profileIds(input);
    assert.ok(!profiles.some(profile => ['debugging', 'coding', 'data_analysis', 'design', 'automation', 'learning'].includes(profile)), JSON.stringify(input));
  }
});

test('nested tasks inside a requested prompt are not direct technical assignments', () => {
  for (const prompt of ['Write a prompt for debugging Java code.', 'Draft a prompt that asks for help to automate browser forms.', 'Create a prompt to clean this CSV dataset.']) {
    assert.ok(!profileIds(prompt).some(profile => ['debugging', 'coding', 'data_analysis', 'design', 'automation'].includes(profile)), prompt);
  }
  const vague = analyzePrompt({ prompt: 'Help with our software project.' });
  assert.equal(vague.readiness.status, 'clarify');
});
