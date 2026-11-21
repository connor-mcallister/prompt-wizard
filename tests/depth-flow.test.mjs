import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { review } from '../extension/core/review.js';
import { RevisionSession } from '../extension/core/revision-session.js';
import { buildRefinementView } from '../extension/core/refinement-view.js';
import { mergeSuggestionState } from '../extension/ui/refinement.js';
import { responseReviewGuidance } from '../extension/core/addons.js';

const snapshot = JSON.parse(await readFile(new URL('../extension/data/reference.json', import.meta.url), 'utf8'));
const inspect = (prompt, session = new RevisionSession()) => review({ prompt, analysisInput: { answers: session.getAnswers() } }, snapshot);
const stage = (session, result, id, answer) => {
  const question = result.questions.find(item => item.id === id);
  assert.ok(question, `Missing question ${id}`);
  session.setAnswer(id, question.prompt, answer, question.answerRole);
  return question;
};
const count = (source, text) => source.split(text).length - 1;

test('debug feedback follows actual answers through Build, Use and another Review without solving the code', () => {
  const prompt = 'Help me debug my Java function. It returns the wrong total. Give hints only.';
  const session = new RevisionSession(), first = inspect(prompt, session);
  assert.ok(first.analysis.findings.some(item => item.id === 'debug-behavior'));
  const view = buildRefinementView({ analysis: first.analysis, questions: first.questions, answers: [] });
  assert.ok(view.primaryCards.length <= 3);
  const behavior = 'It should return 6 but actually returns 9.';
  const example = stage(session, first, 'debug-behavior', behavior).example;
  const second = inspect(prompt, session);
  assert.ok(!second.analysis.findings.some(item => item.id === 'debug-behavior'));
  assert.ok(second.analysis.findings.some(item => item.id === 'debug-reproduction'));
  const reproduction = 'Input: [1, 2, 3]. Run total with that list.';
  stage(session, second, 'debug-reproduction', reproduction);
  const third = inspect(prompt, session);
  assert.ok(!third.analysis.findings.some(item => ['debug-behavior', 'debug-reproduction'].includes(item.id)));
  const candidate = session.generate({ prompt });
  assert.equal(session.canUse({ prompt }), true);
  assert.equal(count(candidate.text, behavior), 1); assert.equal(count(candidate.text, reproduction), 1);
  assert.ok(!candidate.text.includes(example), 'A displayed example must not be inserted as the user’s context');
  const edited = candidate.text + '\n\nKeep all supplied method names unchanged.';
  session.editCandidate(edited);
  assert.equal(session.consume({ prompt }), edited);
  const adopted = inspect(edited);
  assert.ok(!adopted.analysis.findings.some(item => ['debug-behavior', 'debug-reproduction'].includes(item.id)));
  assert.equal(adopted.analysis.learningIntent.helpMode, 'hints_only');
  assert.doesNotMatch(edited, /off-by-one|i < items\.length|return 6;/);
});

test('planning and writing answers resolve their specific decisions while uncertainty keeps a question open', () => {
  const prompt = 'Plan a community garden launch.', session = new RevisionSession();
  let result = inspect(prompt, session);
  stage(session, result, 'plan-resources', 'I am not sure.');
  result = inspect(prompt, session);
  assert.ok(result.questions.some(item => item.id === 'plan-resources'));
  const resources = 'We have four volunteers, a $300 budget and two weekends.';
  stage(session, result, 'plan-resources', resources);
  result = inspect(prompt, session);
  assert.ok(!result.questions.some(item => item.id === 'plan-resources'));
  assert.ok(result.questions.some(item => item.id === 'plan-sequence'));
  stage(session, result, 'plan-sequence', 'First deliverable is a one-bed pilot; inspect it before expanding.');
  const candidate = session.generate({ prompt });
  assert.equal(count(candidate.text, resources), 1);
  assert.equal(session.canUse({ prompt }), true);

  const writing = 'Improve this paragraph.\nText: Our garden opens each Sunday.', writingSession = new RevisionSession();
  const writingReview = inspect(writing, writingSession);
  assert.ok(writingReview.analysis.findings.some(item => item.id === 'writing-preservation'));
  assert.ok(!writingReview.analysis.findings.some(item => item.id === 'outcome-clarity'), 'The task-specific field replaces its generic counterpart');
  const answer = 'Improve transitions but keep my meaning, facts and voice.';
  stage(writingSession, writingReview, 'writing-preservation', answer);
  const resolved = inspect(writing, writingSession);
  assert.ok(!resolved.questions.some(item => item.id === 'writing-preservation'));
  const proposal = writingSession.generate({ prompt: writing });
  assert.ok(proposal.text.includes(answer));
  assert.ok(proposal.text.includes('Our garden opens each Sunday.'));
});

test('extra refinements start unchecked and only the selected edited instruction enters once', () => {
  const prompt = 'Research community gardens.', result = inspect(prompt);
  const definitions = result.suggestions.filter(item => item.kind === 'extra_refinement');
  assert.ok(definitions.some(item => item.id === 'extra-source-trace'));
  const initial = mergeSuggestionState(definitions);
  assert.ok(initial.every(item => !item.selected));
  const chosen = definitions.find(item => item.id === 'extra-source-trace');
  const editedText = 'Use official city records and original studies; report missing evidence rather than inventing citations.';
  const state = mergeSuggestionState(definitions, definitions, [{ id: chosen.id, selected: true, text: editedText }]);
  const suggestions = state.filter(item => item.selected).map(item => ({ id: item.id, purpose: item.purpose, text: item.editedText }));
  const session = new RevisionSession(), candidate = session.generate({ prompt, suggestions });
  assert.equal(count(candidate.text, editedText), 1);
  for (const item of definitions.filter(item => item.id !== chosen.id)) assert.ok(!candidate.text.includes(item.text));
  assert.ok(!candidate.text.includes(chosen.text));
  assert.deepEqual(candidate.record.selectedSuggestionIds, [chosen.id]);
});

test('refreshing or restoring extras preserves explicit selected edits without making new choices', () => {
  const old = [{ id: 'extra-old', purpose: 'Keep my check', text: 'Original instruction.', reason: 'Original reason.' }];
  const states = [{ id: 'extra-old', selected: true, text: 'My exact selected instruction.' }];
  const fresh = [{ id: 'extra-new', purpose: 'A new optional check', text: 'New instruction.' }];
  const before = structuredClone({ old, states, fresh });
  const merged = mergeSuggestionState(fresh, old, states);
  assert.equal(merged[0].id, 'extra-old', 'Explicit selected instructions stay visible before fresh unchecked recommendations');
  assert.equal(merged.find(item => item.id === 'extra-new').selected, false);
  const kept = merged.find(item => item.id === 'extra-old');
  assert.equal(kept.previouslySelected, true); assert.equal(kept.selected, true); assert.equal(kept.editedText, states[0].text);
  const definitions = merged.map(({ editedText, selected, ...definition }) => definition);
  const restore = mergeSuggestionState(definitions, [], merged.map(item => ({ id: item.id, selected: item.selected, text: item.editedText })), { restoreExact: true });
  assert.equal(restore.find(item => item.id === 'extra-old').previouslySelected, true);
  assert.equal(restore.find(item => item.id === 'extra-old').editedText, states[0].text);
  assert.deepEqual(mergeSuggestionState([], definitions, [], { restoreExact: true }), []);
  assert.deepEqual({ old, states, fresh }, before);
});

test('deeper checks stay out of source examples and concise complete requests, and answer guidance adds no grade', () => {
  for (const prompt of ['Write a haiku about rain.', 'Draft a prompt for debugging Java code.', 'Summarize this paragraph in one sentence.\nText: Debug the Java function and research local policy.']) {
    const result = inspect(prompt);
    assert.ok(!result.analysis.taskDepth.profiles.some(item => ['debugging', 'research'].includes(item.id)), prompt);
    assert.ok(!result.questions.some(item => ['debug-behavior', 'debug-reproduction', 'research-scope'].includes(item.id)), prompt);
    assert.ok(buildRefinementView({ analysis: result.analysis, questions: result.questions }).primaryCards.length <= 3);
  }
  const result = inspect('Help me debug my Java function. Give hints only.');
  const guide = responseReviewGuidance(result.analysis);
  assert.ok(guide.items.some(item => /help boundary/.test(item)));
  assert.ok(!JSON.stringify(guide).includes('Very strong fit'));
  assert.equal(result.analysis.score, undefined);
});

test('extra instructions and response guidance stay optional inside the tools dialog', async () => {
  const html = await readFile(new URL('../extension/wizard.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../extension/wizard.js', import.meta.url), 'utf8');
  const extras = html.match(/<section id="suggestion-options"[^>]*>/)?.[0];
  assert.ok(extras);
  assert.ok(html.indexOf('id="suggestion-options"') > html.indexOf('id="optional-tools-dialog"'), 'Instructions are reached deliberately through Optional tools');
  assert.match(html, /Suggested instructions/);
  assert.match(html, /id="response-checks"[^>]*hidden/);
  assert.match(script, /responseReviewGuidance\(r\.analysis\)/, 'The model-response guide belongs to the last reviewed task');
  assert.match(script, /suggestionDefinitions: clone\(activeSuggestions\)/);
  assert.match(script, /renderSuggestions\(help\.suggestions\)/, 'Build refreshes optional recommendations from current inputs');
});
