import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePrompt } from '../extension/core/analyze.js';
import { composePrompt } from '../extension/core/compose.js';

const screenshot = 'I would like help coming up with a new idea for how to test the prompt wizard';
const clarityFindings = analysis => analysis.findings.filter(finding => ['task-clarity', 'subject-clarity'].includes(finding.id));

test('the screenshot request expresses brainstorming a testing idea and remains usable without a redundant task question', () => {
  const analysis = analyzePrompt({ prompt: screenshot });
  assert.deepEqual(clarityFindings(analysis), []);
  assert.notEqual(analysis.readiness.status, 'clarify');
  const proposal = composePrompt({ prompt: screenshot });
  assert.equal(proposal.validation.requiresClarification, false);
  assert.equal(proposal.canUse, true);
  assert.equal(proposal.sourcePrompt, screenshot);
  assert.ok(proposal.text.includes('coming up with a new idea for how to test the prompt wizard'), 'Recognition must not rewrite supplied intent into a different task');
});

test('explicit assistance with ideas or common action gerunds is recognized near the start of a request', () => {
  const requests = [
    'I would like help brainstorming ideas for testing the prompt wizard.',
    'Can you help me come up with ideas for testing the prompt wizard?',
    'Could you help with planning a usability test for our class prototype?',
    'I need assistance with testing the prompt wizard.',
    'Please assist me in reviewing this testing plan.\nText: Ask a participant to revise a vague prompt.',
    'I would like your help writing a thank-you email to Maya.',
    'Help me with new ideas for a wizard usability test.',
    'Help with how to test the prompt wizard.',
  ];
  for (const prompt of requests) {
    assert.deepEqual(clarityFindings(analyzePrompt({ prompt })), [], prompt);
    assert.equal(composePrompt({ prompt }).validation.requiresClarification, false, prompt);
  }
});

test('a requested brainstorming action still needs a subject when no topic is supplied', () => {
  for (const prompt of ['Help coming up with an idea.', 'I would like help with some new ideas.', 'Help me brainstorming new ideas.']) {
    const analysis = analyzePrompt({ prompt });
    assert.equal(analysis.findings.some(finding => finding.id === 'task-clarity'), false, prompt);
    assert.equal(analysis.findings.some(finding => finding.id === 'subject-clarity'), true, prompt);
  }
});

test('assistance paraphrases do not infer a requested action from topic, background, quoted examples or code', () => {
  const vague = [
    { prompt: 'I would like help.' },
    { prompt: 'Help with our prompt wizard.', context: 'We are planning usability tests and brainstorming ideas for the next version.' },
    { prompt: 'Help with our prompt wizard.\n\nContext:\nWe are planning a test and writing instructions for participants.' },
    { prompt: 'Help.\n> I would like help coming up with a new idea for how to test the prompt wizard.' },
    { prompt: 'Help.\n"Help planning a usability test."' },
    { prompt: 'Help.\n```javascript\nconst text = "Help with planning a test";\n```' },
  ];
  for (const input of vague) {
    const analysis = analyzePrompt(input);
    assert.equal(analysis.readiness.status, 'clarify', JSON.stringify(input));
    assert.equal(composePrompt(input).validation.requiresClarification, true, JSON.stringify(input));
  }
});

test('a task-role answer can express the same natural assistance request without becoming background', () => {
  const input = { prompt: 'help', answers: [{ questionId: 'task', answerRole: 'task', answer: screenshot }] };
  assert.deepEqual(clarityFindings(analyzePrompt(input)), []);
  const proposal = composePrompt(input);
  assert.equal(proposal.canUse, true);
  assert.ok(proposal.text.includes(screenshot));
});
