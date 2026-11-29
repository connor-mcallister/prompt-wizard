import { API_STAGES, createApiSession } from '../core/api-review.js';

const SETTINGS_KEY = 'promptWizardApiSettingsV1';
const STAGES = ['interpret', 'suggest', 'rewrite'];

// This stores connection IDs/model names only. Credential entry belongs to the native app.
export function cleanApiSettings(value = {}) {
  const text = value => typeof value === 'string' ? value.slice(0, 120) : '';
  return {
    defaultConnectionId: text(value.defaultConnectionId),
    overrides: Object.fromEntries(STAGES.map(stage => [stage, {
      connectionId: text(value.overrides?.[stage]?.connectionId),
      model: text(value.overrides?.[stage]?.model),
    }])),
  };
}

/** A deliberate connection -> preview -> send -> proposed changes flow. No background requests. */
export function createApiAssistance({ document: doc = globalThis.document, client,
  getInput, getFindings = () => [], getGuidanceLevel = () => 'beginner', canRewrite = () => false,
  onKeepDetails = () => {}, onRewrite = () => {}, storage = globalThis.chrome?.storage?.local,
} = {}) {
  const $ = id => doc.getElementById(id);
  const session = createApiSession({ client });
  let settings = cleanApiSettings(), connections = [], preview = null, currentOptions = null;
  let resultOptions = null, resultValue = null, operation = null, point = 0, cards = [], opener = null;
  let resultId = 0, advanced = false, disposed = false, loadPromise = null, connectionsLoaded = false, openCycle = 0;
  const closeQueue = [];
  const answers = new Map(), instructions = new Map();
  const node = (tag, text, className = '') => {
    const element = doc.createElement(tag); if (text !== undefined) element.textContent = text;
    if (className) element.className = className; return element;
  };
  const message = text => { $('api-status').textContent = text; };
  const persist = async () => { try { await storage?.set({ [SETTINGS_KEY]: cleanApiSettings(settings) }); } catch { message('Connection choices could not be remembered. They still work for this session.'); } };
  function destination(stage = $('api-stage').value) {
    const override = settings.overrides[stage];
    const connection = connections.find(item => item.id === (override.connectionId || settings.defaultConnectionId));
    return connection ? { connection, model: override.model.trim() || connection.model } : null;
  }
  function options() {
    const selected = destination();
    if (!selected) throw new Error('Add a connection, then choose it below.');
    return { ...selected, stage: $('api-stage').value, input: getInput(), findings: getFindings(), guidanceLevel: getGuidanceLevel() };
  }
  function isCurrent(source) {
    try { return Boolean(source && session.isCurrent(source.preview, options())); } catch { return false; }
  }
  function renderChoices() {
    const fill = (select, selected, includeDefault) => {
      select.replaceChildren();
      if (includeDefault) { const option = node('option', 'Use my default connection'); option.value = ''; select.append(option); }
      for (const item of connections) { const option = node('option', `${item.label} · ${item.provider}`); option.value = item.id; select.append(option); }
      select.value = selected;
    };
    if (connectionsLoaded && !connections.some(item => item.id === settings.defaultConnectionId)) settings.defaultConnectionId = connections[0]?.id ?? '';
    fill($('api-connection'), settings.defaultConnectionId, false);
    $('api-connection-field').hidden = !connections.length;
    $('api-remove').disabled = !settings.defaultConnectionId || Boolean(operation);
    $('api-edit').disabled = !settings.defaultConnectionId || Boolean(operation);
    for (const stage of STAGES) {
      if (connectionsLoaded && !connections.some(item => item.id === settings.overrides[stage].connectionId)) settings.overrides[stage].connectionId = '';
      fill($(`api-${stage}-connection`), settings.overrides[stage].connectionId, true);
      $(`api-${stage}-model`).value = settings.overrides[stage].model;
    }
    const selected = destination();
    $('api-destination').textContent = selected ? `${selected.connection.label} → ${selected.connection.provider} → ${selected.model}` : connectionsLoaded ? 'No service connected. Basic review is ready to use.' : 'Choose Check connection setup to read this computer’s saved connections.';
    $('api-preview').disabled = !selected || Boolean(operation);
    $('api-connect').disabled = Boolean(operation);
    $('api-check').disabled = Boolean(operation);
  }
  function statusData(data) {
    connectionsLoaded = true;
    connections = Array.isArray(data?.connections) ? data.connections.slice(0, 8) : [];
    renderChoices();
    renderUsage(data?.usage);
    $('api-home-status').textContent = connections.length ? 'Personal AI connection available · sends only when you choose Send.' : 'Optional · use your own API account';
  }
  function renderUsage(usage) {
    $('api-usage').textContent = usage ? `${usage.used} of ${usage.limit} local daily attempts used at last check (${usage.day}, UTC). Failed or stopped requests may still cost money.` : '';
  }
  function clearResult() {
    resultValue = null; resultOptions = null; cards = []; point = 0; answers.clear(); instructions.clear();
    $('api-result').hidden = true; $('api-result-card').replaceChildren();
  }
  function invalidate({ results = true } = {}) {
    preview = null; currentOptions = null; session.clear();
    $('api-send').disabled = true;
    $('api-share').hidden = true;
    $('api-choices').hidden = false;
    if (results) clearResult();
  }
  function busy(value) {
    $('api-stop').hidden = !value; $('api-send').disabled = value || !preview;
    renderChoices();
  }
  async function connect(action, connectionId) {
    if (operation) return;
    invalidate();
    const controller = operation = new AbortController(); busy(true);
    message(action === 'configure' ? 'Opening the companion’s connection window. Enter the key there.' : 'Checking this computer’s companion. No model request is sent.');
    try {
      // Called from a deliberate button action; permission is never requested during startup.
      if (!await client.requestAccess()) { message('Companion access was not allowed. Basic review still works.'); return; }
      const data = action === 'configure' ? await client.configure(connectionId ? { connectionId } : {}, { signal: controller.signal }) : await client.status({ signal: controller.signal });
      if (controller.signal.aborted || disposed) return;
      statusData(data); await persist();
      message(connections.length ? 'Connection saved on this computer. Choose a task, then preview the request.' : 'Companion ready. Choose Add a connection to enter your key in its window.');
    } catch { if (!controller.signal.aborted) message('The companion could not connect. Open Setup instructions, install it for this extension, then check again. Your draft is unchanged.'); }
    finally { if (operation === controller) { operation = null; busy(false); } }
  }
  function showPreview() {
    if (operation) return;
    clearResult();
    try {
      if ($('api-stage').value === 'rewrite' && !canRewrite()) throw new Error('Build a current revised prompt and resolve its flagged conflicts first. Then ask for better wording.');
      currentOptions = options(); preview = session.preview(currentOptions);
      $('api-share-destination').textContent = `${preview.destination.label} · ${preview.destination.provider} · ${preview.destination.model}`;
      $('api-shared-input').value = preview.request.input;
      $('api-shared-draft').value = preview.snapshot.preview || preview.snapshot.prompt;
      $('api-share-summary').textContent = `Includes your draft${preview.snapshot.preview ? ' and current preview' : ''}, added context, desired outcome, ${preview.snapshot.answers.length} clarification answer(s), ${preview.snapshot.suggestions.filter(item => item.selected !== false).length} selected instruction(s), help boundary and ${preview.snapshot.localFindings.length} local finding(s).`;
      $('api-shared-policy').value = preview.request.system;
      $('api-request-limit').textContent = `Response limit: ${preview.request.maxOutputTokens} tokens. No automatic follow-up requests or retries.`;
      $('api-choices').hidden = true; $('api-shared-details').hidden = true;
      $('api-inspect').setAttribute('aria-expanded', 'false'); $('api-share').hidden = false; $('api-send').disabled = false;
      message('Review what will be shared. Nothing has been sent.');
      $('api-share-title').focus();
    } catch (error) { invalidate(); message(error.message || 'Add a draft and choose a connected service first.'); }
  }
  async function send() {
    if (!preview || operation) return;
    const source = { preview, options: currentOptions };
    if (!isCurrent(source)) { invalidate(); message('Your draft, details or connection changed. Preview the request again before sending.'); return; }
    const controller = operation = new AbortController(); busy(true); message('Requesting optional AI help… Your draft is unchanged.');
    try {
      const outcome = await session.send(preview, { current: options, confirmed: true, signal: controller.signal });
      if (controller.signal.aborted || disposed) return;
      if (outcome.usage) renderUsage(outcome.usage);
      else $('api-usage').textContent = 'The usage display needs another check after this attempt. Failed or stopped requests may still cost money.';
      if (outcome.status !== 'suggestion') { message(outcome.message || 'No suggestion was available. Your draft is unchanged.'); return; }
      if (!isCurrent(source)) { message('Your inputs changed while waiting. This reply was left out. Preview a new request when ready.'); return; }
      resultOptions = source; resultValue = outcome.value; resultId++; buildCards();
      $('api-share').hidden = true; $('api-result').hidden = false;
      message(`An AI suggestion is ready. Read each point and keep only what helps.${outcome.servedModel ? ` Service-reported model: ${outcome.servedModel}.` : ' The actual backend model was not independently verified.'}`); renderCard();
    } catch { message('The AI request could not finish. Your draft is unchanged. It was not retried.'); }
    finally { if (operation === controller) { operation = null; busy(false); $('api-send').disabled = true; } }
  }
  function buildCards() {
    cards = [];
    if (resultValue.interpretation) cards.push({ type: 'interpretation', text: resultValue.interpretation });
    for (const [index, item] of (resultValue.questions ?? []).entries()) cards.push({ type: 'question', index, ...item });
    for (const [index, item] of (resultValue.suggestions ?? []).entries()) cards.push({ type: 'suggestion', index, ...item });
    if (resultValue.revisedPrompt) cards.push({ type: 'rewrite', text: resultValue.revisedPrompt });
    for (const warning of resultValue.warnings ?? []) cards.push({ type: 'warning', text: warning });
    if (!cards.length) cards.push({ type: 'warning', text: 'No extra changes were suggested. You can continue with the offline review.' });
    point = 0;
  }
  function renderCard() {
    const card = cards[point]; if (!card) return;
    const host = $('api-result-card'); host.replaceChildren();
    $('api-point').textContent = `${point + 1} of ${cards.length}`;
    $('api-back').disabled = point === 0; $('api-next').disabled = point >= cards.length - 1;
    const title = { interpretation: 'How the AI understood your request', question: card.question, suggestion: card.title, rewrite: 'Proposed wording', warning: 'Keep in mind' }[card.type];
    host.append(node('h3', title));
    if (card.type === 'question') {
      if (card.why) host.append(node('p', card.why, 'helper'));
      const label = node('label', 'Your answer · kept locally until another Send'); label.htmlFor = 'api-point-answer';
      const field = node('textarea'); field.id = 'api-point-answer'; field.value = answers.get(card.index) ?? ''; field.maxLength = 3000;
      field.addEventListener('input', () => answers.set(card.index, field.value)); host.append(label, field);
    } else if (card.type === 'suggestion') {
      host.append(node('p', card.detail));
      if (card.question) {
        const label = node('label', card.question); label.htmlFor = 'api-suggestion-answer';
        const field = node('textarea'); field.id = 'api-suggestion-answer'; field.maxLength = 3000; field.value = answers.get(`suggest-${card.index}`) ?? '';
        field.addEventListener('input', () => answers.set(`suggest-${card.index}`, field.value)); host.append(label, field);
      }
      if (card.instruction) {
        const label = node('label'), field = node('input'); field.type = 'checkbox'; field.checked = instructions.has(card.index);
        field.addEventListener('change', () => { if (field.checked) instructions.set(card.index, card); else instructions.delete(card.index); });
        label.append(field, doc.createTextNode(' Include this instruction when I keep these details')); host.append(node('blockquote', card.instruction), label);
      }
    } else if (card.type === 'rewrite') {
      const field = node('textarea'); field.value = card.text; field.readOnly = true; field.setAttribute('aria-label', 'AI proposed wording'); host.append(field);
      const apply = node('button', 'Put this in the preview', 'primary'); apply.type = 'button';
      apply.addEventListener('click', () => {
        if (!isCurrent(resultOptions)) { invalidate(); message('Your inputs changed. Ask for a new suggestion before applying it.'); return; }
        onRewrite(card.text); invalidate(); message('Put in the editable preview. Check it, then choose Use or Copy in the main flow.'); close();
      }); host.append(apply);
    } else host.append(node('p', card.text));
    $('api-keep').hidden = !cards.some(item => item.type === 'question' || item.type === 'suggestion');
  }
  function keepDetails() {
    if (!isCurrent(resultOptions)) { invalidate(); message('Your inputs changed. Ask for fresh feedback before keeping its details.'); return; }
    // Only the same explicitly asked, still-required local task question can
    // supply task intent. Other API questions remain ordinary clarifications.
    const taskQuestion = (resultOptions.options.findings ?? []).find(finding => finding.id === 'task-clarity'
      && finding.clarification?.id === 'task' && finding.clarification.answerRole === 'task'
      && finding.clarification.requiredForReadiness === true)?.clarification;
    const questionText = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const keptAnswer = (question, answer, id) => {
      const matchesTask = taskQuestion && questionText(question) === questionText(taskQuestion.prompt);
      return { questionId: matchesTask ? taskQuestion.id : id,
        question: matchesTask ? taskQuestion.prompt : question, answer,
        ...(matchesTask ? { answerRole: taskQuestion.answerRole } : {}) };
    };
    const keptAnswers = (resultValue.questions ?? []).flatMap((item, index) => String(answers.get(index) ?? '').trim()
      ? [keptAnswer(item.question, answers.get(index).trim(), `api-${resultId}-${index}`)] : []);
    for (const [index, item] of (resultValue.suggestions ?? []).entries()) {
      const answer = String(answers.get(`suggest-${index}`) ?? '').trim();
      if (item.question && answer) keptAnswers.push(keptAnswer(item.question, answer, `api-${resultId}-suggest-${index}`));
    }
    const keptInstructions = [...instructions.values()].map(item => ({ id: `api-${resultId}-suggestion-${item.index}`, purpose: item.title, text: item.instruction }));
    if (!keptAnswers.length && !keptInstructions.length) { message('Answer a question or select an instruction first. You can also close this window and keep your draft.'); return; }
    onKeepDetails({ answers: keptAnswers, suggestions: keptInstructions });
    invalidate(); message('Kept for this draft. Build the revised prompt to include your choices. Nothing else was sent.'); close();
  }
  function stop() {
    operation?.abort(); operation = null; invalidate(); busy(false);
    message('Stopped waiting. A request already sent may still be billed. Your draft is unchanged.');
  }
  async function open(event) {
    opener = event?.currentTarget ?? doc.activeElement;
    const cycle = ++openCycle;
    loadPromise ??= (async () => { try { settings = cleanApiSettings((await storage?.get(SETTINGS_KEY))?.[SETTINGS_KEY]); } catch {} renderChoices(); })();
    await loadPromise;
    if (disposed || cycle !== openCycle) return;
    if (!$('api-dialog').open) $('api-dialog').showModal();
    $('api-title').focus();
  }
  function close() { if ($('api-dialog').open) { closeQueue.push({ cycle: openCycle, opener }); $('api-dialog').close(); } }
  $('api-open').addEventListener('click', open);
  $('api-close').addEventListener('click', close);
  $('api-dialog').addEventListener('close', () => {
    const closed = closeQueue.shift() ?? { cycle: openCycle, opener };
    if (closed.cycle !== openCycle || $('api-dialog').open) return;
    if (operation) stop();
    if (closed.opener?.isConnected !== false) closed.opener?.focus();
  });
  $('api-connect').addEventListener('click', () => connect('configure'));
  $('api-edit').addEventListener('click', () => connect('configure', settings.defaultConnectionId));
  $('api-check').addEventListener('click', () => connect('status'));
  $('api-remove').addEventListener('click', async () => {
    if (!settings.defaultConnectionId || operation) return;
    const controller = operation = new AbortController(); invalidate(); busy(true);
    try { statusData(await client.remove(settings.defaultConnectionId, { signal: controller.signal })); await persist(); message('Saved connection removed. A provider-issued key can also be revoked in that provider’s account.'); }
    catch { message('The connection could not be removed. Check the companion setup and try again.'); }
    finally { if (operation === controller) { operation = null; busy(false); } }
  });
  $('api-connection').addEventListener('change', () => { settings.defaultConnectionId = $('api-connection').value; invalidate(); renderChoices(); void persist(); });
  $('api-stage').addEventListener('change', () => { invalidate(); renderChoices(); message('Choose Preview request to see what this task will share.'); });
  $('api-advanced-button').addEventListener('click', () => { advanced = !advanced; $('api-advanced').hidden = !advanced; $('api-advanced-button').setAttribute('aria-expanded', String(advanced)); });
  for (const stage of STAGES) for (const field of ['connection', 'model']) $(`api-${stage}-${field}`).addEventListener(field === 'model' ? 'input' : 'change', () => {
    settings.overrides[stage] = { connectionId: $(`api-${stage}-connection`).value, model: $(`api-${stage}-model`).value };
    invalidate(); $('api-destination').textContent = destination() ? `${destination().connection.label} → ${destination().connection.provider} → ${destination().model}` : 'Choose a connected service'; void persist();
  });
  $('api-preview').addEventListener('click', showPreview); $('api-send').addEventListener('click', send);
  $('api-share-back').addEventListener('click', () => invalidate()); $('api-stop').addEventListener('click', stop);
  $('api-result-back').addEventListener('click', () => { invalidate(); message('Choose another task or connection, then preview a new request.'); });
  $('api-inspect').addEventListener('click', () => { $('api-shared-details').hidden = !$('api-shared-details').hidden; $('api-inspect').setAttribute('aria-expanded', String(!$('api-shared-details').hidden)); });
  $('api-back').addEventListener('click', () => { if (point > 0) { point--; renderCard(); } });
  $('api-next').addEventListener('click', () => { if (point < cards.length - 1) { point++; renderCard(); } });
  $('api-keep').addEventListener('click', keepDetails);
  $('api-extension-id').value = globalThis.chrome?.runtime?.id ?? 'Load this extension in Chrome to see its ID';
  for (const stage of API_STAGES) { const option = node('option', stage.label); option.value = stage.id; $('api-stage').append(option); }
  renderChoices();
  return { open, clear: () => { operation?.abort(); operation = null; invalidate(); busy(false); },
    dispose: () => { disposed = true; operation?.abort(); session.clear(); clearResult(); },
    invalidateIfChanged: () => {
      if (preview && !isCurrent({ preview })) { invalidate(); if (operation) stop(); message('Your draft or details changed. Preview a fresh request when ready.'); }
    },
  };
}
