import test from 'node:test';
import assert from 'node:assert/strict';
import { composePrompt, parsePromptInput, inspectPromptConflict, COMPOSER_VERSION } from '../extension/core/compose.js';

const request = 'okay, can you give me a draft prompt to send to the wizard?';
const context = 'i am working within codex on the AI librarian plugin!';

test('reported regression produces one complete prompt with integrated context and a deliverable', () => {
  const original = `${request}\n\nAdditional context: ${context}`;
  const result = composePrompt({ prompt: original });
  assert.equal(result.method, 'local_template');
  assert.equal(result.version, COMPOSER_VERSION);
  assert.ok(result.text.startsWith('Task:\nDraft a prompt I can submit to the wizard.'));
  assert.ok(result.text.includes(`Context:\n${context}`));
  assert.match(result.text, /Return one self-contained, ready-to-copy prompt that uses the context above/);
  assert.doesNotMatch(result.text, /Additional context:/);
  assert.notEqual(result.text, original);
  assert.equal(result.sourcePrompt, original);
  assert.equal(result.unresolved[0].id, 'prompt-purpose');
  assert.doesNotMatch(result.text, /implement|Manifest|Chrome|benchmark|build a plugin/);
});

test('explicit supplied purpose is included without inferred project requirements', () => {
  const result = composePrompt({ prompt: request, context, goal: 'Test whether the wizard distinguishes code explanation from debugging.' });
  assert.ok(result.text.includes('Desired outcome:\nTest whether the wizard distinguishes code explanation from debugging.'));
  assert.deepEqual(result.unresolved, []);
  assert.doesNotMatch(result.text, /Manifest|paid API|user study|must use/);
});

test('the prompt-purpose clarification supplies the missing intended task', () => {
  const result = composePrompt({ prompt: request, context, task: { taskId: 'prompt_drafting', label: 'Draft a prompt', corrected: true },
    answers: [{ questionId: 'prompt-purpose', question: 'What should the new prompt ask the tool to do?', answer: 'Test whether the wizard distinguishes code explanation from debugging.' }] });
  assert.match(result.text, /Desired outcome:\nTest whether the wizard distinguishes code explanation from debugging\./);
  assert.deepEqual(result.unresolved, []);
  assert.doesNotMatch(result.text, /If the prompt's intended task is unclear/);
});

test('applying then clarifying a proposal refreshes only generated output boilerplate', () => {
  const first = composePrompt({ prompt: request, context });
  assert.match(first.text, /If the prompt's intended task is unclear/);
  const answer = { questionId: 'prompt-purpose', answer: 'Test the wizard with a code explanation request.' };
  const second = composePrompt({ prompt: first.text, context, answers: [answer] });
  assert.match(second.text, /Desired outcome:\nTest the wizard with a code explanation request\./);
  assert.doesNotMatch(second.text, /If the prompt's intended task is unclear/);
  assert.match(second.text, /Return one self-contained, ready-to-copy prompt that uses the context above\./);
  assert.deepEqual(second.unresolved, []);

  const customOutput = 'Return two draft alternatives as JSON.\nPreserve this custom second line exactly.';
  const edited = first.text.slice(0, first.text.indexOf('Output:\n')) + `Output:\n${customOutput}`;
  const custom = composePrompt({ prompt: edited, answers: [answer] });
  assert.ok(custom.text.endsWith(`Output:\n${customOutput}`));
  assert.doesNotMatch(custom.text, /Return one self-contained, ready-to-copy prompt/);
});

test('generated output updates its context reference when context is newly supplied', () => {
  const first = composePrompt({ prompt: request });
  assert.doesNotMatch(first.text, /uses the context above/);
  const next = composePrompt({ prompt: first.text, context });
  assert.match(next.text, /Return one self-contained, ready-to-copy prompt that uses the context above\./);
});

test('only selected additions are included and edited text is preserved', () => {
  const input = { prompt: 'Please explain the function below. Do not rewrite it.', suggestions: [
    { id: 'chosen', text: 'Use my exact custom explanation format.', selected: true },
    { id: 'rejected', text: 'Rewrite the function entirely.', selected: false },
  ] };
  const result = composePrompt(input);
  assert.match(result.text, /Explain the function below\. Do not rewrite it\./);
  assert.match(result.text, /Use my exact custom explanation format\./);
  assert.doesNotMatch(result.text, /Rewrite the function entirely/);
  assert.deepEqual(result.selectedSuggestionIds, ['chosen']);
  assert.equal(input.prompt, 'Please explain the function below. Do not rewrite it.');
});

test('source code fences, quoted wording and internal indentation are preserved exactly', () => {
  const material = '```js\r\nfunction total(xs) {\r\n  return xs.reduce((a, x) => a + x, 0);\r\n}\r\n// Additional context: this is source text\r\n```';
  const quote = '> "Do not change my punctuation?!"';
  const result = composePrompt({ prompt: `Could you explain this function without changing it?\r\n\r\n${material}\r\n\r\n${quote}`, context: 'This is a learning exercise.' });
  assert.ok(result.text.includes(material));
  assert.ok(result.text.includes(quote));
  assert.match(result.text, /without changing it\./);
  assert.equal(result.text.match(/This is a learning exercise\./g).length, 1);
});

test('legacy context splitter ignores markers inside fenced and quoted source material', () => {
  const prompt = 'Analyze this text.\n\n```text\nAdditional context: literal material\n```\n\n> Additional context: a quoted label\n\nAdditional context: deliberately added facts';
  const parts = parsePromptInput(prompt);
  assert.match(parts.request, /Additional context: literal material/);
  assert.match(parts.request, /> Additional context: a quoted label/);
  assert.deepEqual(parts.legacyContext, ['deliberately added facts']);
});

test('recomposing is idempotent and does not multiply context or accepted instructions', () => {
  const input = { prompt: request, context, suggestions: [{ id: 'context', text: 'Ask about missing material before assuming it.' }] };
  const first = composePrompt(input);
  const second = composePrompt({ ...input, prompt: first.text });
  assert.equal(second.text, first.text);
  assert.equal(second.text.split(context).length, 2);
  assert.equal(second.text.split('Ask about missing material before assuming it.').length, 2);
  assert.equal(composePrompt(input).text, first.text);
});

test('suggestions already present in a draft are not duplicated', () => {
  const text = 'Do not rewrite the supplied code.';
  const result = composePrompt({ prompt: `Explain this code.\n\n${text}`, suggestions: [{ id: 'keep', text }, { id: 'duplicate', text }] });
  assert.equal(result.text.split(text).length, 2);
});

test('repeated generation keeps multiple context and clarification paragraphs only once', () => {
  const input = { prompt: 'Please explain the report.', context: ['This report is for my course.', 'The audience is my project group.'],
    answers: [{ questionId: 'intent', question: 'What tone?', answer: 'Friendly.' }, { questionId: 'length', question: 'How long?', answer: 'Two paragraphs.' }] };
  const first = composePrompt(input);
  const second = composePrompt({ ...input, prompt: first.text });
  assert.equal(second.text, first.text);
});

test('typed context answers are integrated while other explicit clarifications retain their question', () => {
  const result = composePrompt({ prompt: 'Please summarize my report.', answers: [
    { questionId: 'context', question: 'What context matters?', answer: 'The audience is my course team.' },
    { questionId: 'intent', question: 'Persuasive argument or open comparison?', answer: 'Keep my persuasive position.' },
    { questionId: 'context', answer: 'Do not include this.', selected: false },
  ] });
  assert.match(result.text, /Context:\nThe audience is my course team\./);
  assert.match(result.text, /Persuasive argument or open comparison\?\nKeep my persuasive position\./);
  assert.doesNotMatch(result.text, /Do not include this/);
});

test('leading premises and conflicting user constraints are preserved rather than silently resolved', () => {
  const prompt = 'Write a persuasive summary showing why our option is obviously best. Keep it under 100 words. Also use at least 300 words.';
  const result = composePrompt({ prompt });
  assert.ok(result.text.includes(prompt));
  assert.doesNotMatch(result.text, /counterevidence|open comparison|bias removed|neutral argument/);
});

test('an explicitly corrected interpretation supplements rather than erases the supplied constraints', () => {
  const prompt = 'Explain this function. Keep variable names and code unchanged.';
  const result = composePrompt({ prompt, task: { taskId: 'explain_code', corrected: true, summary: 'Explain the design choices without rewriting code.' } });
  assert.ok(result.text.includes(prompt));
  assert.match(result.text, /Desired outcome:\nExplain the design choices without rewriting code\./);
});

test('quoted requests and raw code are not normalized as conversational instructions', () => {
  for (const prompt of ['"Can you write a function?" is the sentence I want analyzed.', '    can you keep these leading spaces?', '```text\ncan you change this literal sentence?\n```']) {
    assert.ok(composePrompt({ prompt }).text.includes(prompt));
  }
});

test('empty drafts fail usefully while vague tasks do not gain invented scope', () => {
  assert.throws(() => composePrompt({ prompt: '   ' }), /Add a draft prompt/);
  assert.throws(() => composePrompt({ prompt: 'Additional context: a project name' }), /Add the task/);
  const result = composePrompt({ prompt: 'Help me with this.', context: 'I am working on a plugin.' });
  assert.equal(result.text, 'Task:\nHelp me with this.\n\nContext:\nI am working on a plugin.');
});

const studentCode = 'function total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}';
const studentPrompt = `Task:\nFind the bug in this function and suggest the smallest change that fixes it.\n\n${studentCode}\n\nContext:\nusing this for schoolwork, i need to still come up with my own solutions & answers but am having trouble finding the problem\n\nDesired outcome:\nshould focus on finding the bug only, but not explain how to fix it\n\nSelected instructions:\nIdentify the likely cause, propose the smallest targeted change, and describe a check that would confirm the fix. Preserve unrelated behavior.`;

test('the supplied schoolwork case remains blocked when its fix/diagnosis conflict is undecided', () => {
  const result = composePrompt({ prompt: studentPrompt });
  assert.equal(inspectPromptConflict({ prompt: studentPrompt }).requiresResolution, true);
  assert.equal(result.validation.requiresResolution, true);
  assert.equal(result.canUse, false);
  assert.ok(result.text.includes(studentPrompt));
  assert.equal(result.sourcePrompt, studentPrompt);
  assert.ok(result.unresolved.some(item => item.id === 'help-boundary-conflict'));
});

test('an explicit diagnosis-only choice replaces competing repair requests but preserves the supplied code and context', () => {
  const result = composePrompt({ prompt: studentPrompt, resolution: { helpLevel: 'diagnosis_only' } });
  assert.equal(result.canUse, true);
  assert.equal(result.validation.requiresResolution, false);
  assert.match(result.text, /^Task:\nHelp me locate the likely problem in this function\./);
  assert.ok(result.text.includes(studentCode));
  assert.match(result.text, /Context:\nusing this for schoolwork, i need to still come up with my own solutions & answers but am having trouble finding the problem/);
  assert.match(result.text, /Desired outcome:\nshould focus on finding the bug only, but not explain how to fix it/);
  assert.doesNotMatch(result.text, /suggest the smallest change that fixes it|propose the smallest targeted change/);
  assert.equal(result.sourcePrompt, studentPrompt);
  assert.equal(result.inputRecord.resolution.helpLevel, 'diagnosis_only');
  assert.ok(result.changes.some(item => item.section === 'Task' && item.before.includes('suggest the smallest change') && !item.after.includes('suggest')));
  assert.ok(result.changes.some(item => item.section === 'Selected instructions' && item.before.includes('propose') && !item.after.includes('propose')));
});

test('hints-only is distinct from diagnosis-only and does not volunteer the actual bug or fix', () => {
  const result = composePrompt({ prompt: studentPrompt, resolution: { helpLevel: 'hints_only' } });
  assert.equal(result.canUse, true);
  assert.ok(result.text.includes(studentCode));
  assert.match(result.text, /one small hint or guiding question at a time/);
  assert.match(result.text, /Do not reveal the exact bug/);
  assert.doesNotMatch(result.text, /Identify the likely problem and the evidence|suggest the smallest change|propose the smallest targeted change/);
  assert.ok(result.changes.some(item => item.section === 'Desired outcome'));
});

test('keep-fix explicitly overrides the conflicting no-fix goal in the proposal only', () => {
  const result = composePrompt({ prompt: studentPrompt, resolution: { helpLevel: 'full_solution' } });
  assert.equal(result.canUse, true);
  assert.match(result.text, /Find the bug in this function and suggest the smallest change that fixes it\./);
  assert.match(result.text, /Desired outcome:\nFind the bug and explain a minimal targeted fix/);
  assert.ok(result.text.includes(studentCode));
  assert.equal(result.sourcePrompt, studentPrompt);
  assert.ok(result.changes.some(item => item.section === 'Desired outcome' && item.before.includes('not explain')));
});

test('staged goals and selected suggestions are checked before generating a usable proposal', () => {
  const input = { prompt: 'Find the bug in this function and suggest the smallest change that fixes it.\n\n' + studentCode,
    goal: 'should focus on finding the bug only, but not explain how to fix it',
    suggestions: [{ id: 'debugging', text: 'Identify the likely cause, propose the smallest targeted change, and describe a check that would confirm the fix. Preserve unrelated behavior.' }] };
  assert.equal(composePrompt(input).canUse, false);
  assert.equal(composePrompt({ ...input, resolution: { helpLevel: 'diagnosis_only' } }).canUse, true);
});

test('academic context alone does not select a help level or rewrite the task', () => {
  const input = { prompt: 'Find the bug in this function and suggest the smallest change that fixes it.\n\n' + studentCode, context: 'This is schoolwork.' };
  const result = composePrompt(input);
  assert.equal(result.canUse, true);
  assert.match(result.text, /suggest the smallest change that fixes it/);
  assert.doesNotMatch(result.text, /Help boundary:/);
  assert.equal(result.inputRecord.resolution.helpLevel, 'unspecified');
});

test('unknown custom repair instructions stay intact and require a manual correction rather than losing constraints', () => {
  const custom = 'Provide a working patch in JSON, and keep every original comment.';
  const result = composePrompt({ prompt: `Locate the defect without a fix.\n\n${studentCode}`, suggestions: [{ id: 'custom', text: custom }], resolution: { helpLevel: 'diagnosis_only' } });
  assert.ok(result.text.includes(custom));
  assert.ok(result.text.includes(studentCode));
  assert.equal(result.canUse, false);
  assert.match(result.unresolved.find(item => item.id === 'help-boundary-conflict').detail, /custom instructions/);
});

test('resolved help boundaries remain stable when the complete proposal is regenerated', () => {
  const first = composePrompt({ prompt: studentPrompt, resolution: { helpLevel: 'diagnosis_only' } });
  const second = composePrompt({ prompt: first.text, resolution: { helpLevel: 'diagnosis_only' } });
  assert.equal(second.text, first.text);
  assert.equal(second.canUse, true);
});

test('switching an adopted generated proposal between help levels updates all recognized instructions', () => {
  for (const from of ['diagnosis_only', 'hints_only', 'full_solution']) {
    const previous = composePrompt({ prompt: studentPrompt, resolution: { helpLevel: from } });
    for (const to of ['diagnosis_only', 'hints_only', 'full_solution']) {
      const next = composePrompt({ prompt: previous.text, resolution: { helpLevel: to } });
      assert.equal(next.canUse, true, `${from} -> ${to}`);
      assert.ok(next.text.includes(studentCode), `${from} -> ${to}: source code`);
      if (to === 'full_solution') {
        assert.match(next.text, /suggest the smallest change that fixes it/);
        assert.doesNotMatch(next.text, /Do not reveal the exact bug|Do not provide a fix/);
      } else if (to === 'diagnosis_only') {
        assert.match(next.text, /Help me locate the likely problem/);
        assert.doesNotMatch(next.text, /Do not reveal the exact bug|suggest the smallest change that fixes it/);
      } else {
        assert.match(next.text, /Help me investigate this function with one small hint/);
        assert.doesNotMatch(next.text, /Help me locate the likely problem|suggest the smallest change that fixes it/);
      }
    }
  }
});

test('thank-you note requests use relevant full, feedback-only and hints-only boundaries', () => {
  const prompt = 'Write a thank-you note to my teacher for helping with my project. Keep it warm and under 80 words.';
  const context = 'She stayed after class to explain the assignment.';
  const expected = {
    full_solution: /Complete the requested task using the context and constraints above\./,
    diagnosis_only: /Point out the main issue or missing information[\s\S]*Do not supply a complete answer or rewrite/,
    hints_only: /one small hint or guiding question at a time[\s\S]*Do not provide a complete answer or draft/,
  };
  for (const [helpLevel, boundary] of Object.entries(expected)) {
    const result = composePrompt({ prompt, context, resolution: { helpLevel } });
    assert.equal(result.canUse, true, helpLevel);
    assert.ok(result.text.startsWith(`Task:\n${prompt}\n\n`), helpLevel);
    assert.ok(result.text.includes(`Context:\n${context}`), helpLevel);
    assert.match(result.text, boundary, helpLevel);
    assert.doesNotMatch(result.text, /\b(?:bug|fix|repair|patch)\b|corrected code|supplied code/i, helpLevel);
    assert.equal(result.sourcePrompt, prompt, helpLevel);
    assert.equal(result.inputRecord.prompt, prompt, helpLevel);
  }
});

test('general help boundaries remain stable and can switch modes without adding debugging instructions', () => {
  const prompt = 'Help me improve this thank-you note. Keep my greeting and sign-off.\n\n```text\nDear Ms. Lee,\nThank you for helping me with my project.\nSincerely, Alex\n```';
  for (const from of ['diagnosis_only', 'hints_only', 'full_solution']) {
    const previous = composePrompt({ prompt, resolution: { helpLevel: from } });
    assert.equal(composePrompt({ prompt: previous.text, resolution: { helpLevel: from } }).text, previous.text, from);
    for (const to of ['diagnosis_only', 'hints_only', 'full_solution']) {
      const next = composePrompt({ prompt: previous.text, resolution: { helpLevel: to } });
      assert.equal(next.canUse, true, `${from} -> ${to}`);
      assert.ok(next.text.includes(prompt), `${from} -> ${to}: source and constraints`);
      assert.equal(next.text.match(/Help boundary:/g).length, 1, `${from} -> ${to}`);
      assert.doesNotMatch(next.text, /\b(?:bug|fix|repair|patch)\b|corrected code|supplied code/i, `${from} -> ${to}`);
      if (to === 'full_solution') assert.doesNotMatch(next.text, /leave the work to me|pause for my attempt/);
      else if (to === 'diagnosis_only') assert.doesNotMatch(next.text, /Complete the requested task|pause for my attempt/);
      else assert.doesNotMatch(next.text, /Complete the requested task|Point out the main issue/);
    }
  }
});

test('debugging requests keep their boundaries while all supplied code and custom constraints remain intact', () => {
  const code = '```js\r\nfunction total(xs) {\r\n  return xs.reduce((a, x) => a + x, 0);\r\n}\r\n```';
  const prompt = `Find the bug in the material below. Keep all names and comments unchanged.\r\n\r\n${code}`;
  for (const helpLevel of ['diagnosis_only', 'hints_only', 'full_solution']) {
    const result = composePrompt({ prompt, context: 'This is from my own project.', resolution: { helpLevel } });
    assert.equal(result.canUse, true, helpLevel);
    assert.ok(result.text.includes(prompt), helpLevel);
    assert.ok(result.text.includes(code), helpLevel);
    assert.equal(result.sourcePrompt, prompt, helpLevel);
    if (helpLevel === 'diagnosis_only') assert.match(result.text, /Keep the supplied code unchanged\./);
    else if (helpLevel === 'hints_only') assert.match(result.text, /Do not reveal the exact bug, a fix, or corrected code/);
    else assert.match(result.text, /explain a targeted fix/);
    assert.equal(composePrompt({ prompt: result.text, resolution: { helpLevel } }).text, result.text, `${helpLevel}: round trip`);
  }
  const recognized = composePrompt({ prompt: 'Find the bug in this function and suggest the smallest change that fixes it.', resolution: { helpLevel: 'diagnosis_only' } });
  assert.match(recognized.text, /^Task:\nHelp me locate the likely problem in this function\./);
  assert.match(recognized.text, /Keep the supplied code unchanged\./);
});

test('code supplied for explanation, writing or unspecified help does not introduce a debugging task', () => {
  const code = '```js\nfunction total(xs) {\n  return xs.reduce((a, x) => a + x, 0);\n}\n```';
  for (const request of ['Explain this function without rewriting it.', 'Write a function following the style below.', 'Help me with the material below.']) {
    const prompt = `${request}\n\n${code}`;
    for (const helpLevel of ['diagnosis_only', 'hints_only', 'full_solution']) {
      const result = composePrompt({ prompt, resolution: { helpLevel } });
      const vagueTask = request === 'Help me with the material below.';
      assert.equal(result.canUse, !vagueTask, `${request}: ${helpLevel}`);
      assert.equal(result.validation.requiresClarification, vagueTask, 'Code alone does not specify the requested action');
      assert.ok(result.text.includes(prompt), `${request}: ${helpLevel}: source and constraints`);
      assert.doesNotMatch(result.text, /\b(?:bug|fix|repair|patch)\b|corrected code|supplied code/i, `${request}: ${helpLevel}`);
      assert.equal(composePrompt({ prompt: result.text, resolution: { helpLevel } }).text, result.text, `${request}: ${helpLevel}: round trip`);
    }
  }
  const identified = composePrompt({ prompt: `Help me with the material below.\n\n${code}`, task: { taskId: 'debugging', corrected: true }, resolution: { helpLevel: 'hints_only' } });
  assert.match(identified.text, /Do not reveal the exact bug, a fix, or corrected code/);
  assert.ok(identified.text.includes(code));
});

test('an earlier debugging boundary on a writing task is replaced by the relevant general boundary', () => {
  const prompt = 'Task:\nWrite a thank-you note to my teacher.\n\nHelp boundary:\nFind the problem, explain a targeted fix, and describe a check that would confirm it. Preserve unrelated behavior.';
  const result = composePrompt({ prompt, resolution: { helpLevel: 'full_solution' } });
  assert.match(result.text, /Task:\nWrite a thank-you note to my teacher\./);
  assert.match(result.text, /Help boundary:\nComplete the requested task/);
  assert.doesNotMatch(result.text, /targeted fix|Preserve unrelated behavior/);
  assert.equal(result.sourcePrompt, prompt);
});
