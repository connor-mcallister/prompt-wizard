import { API_STAGES, API_PROVIDERS, createApiSession } from '../core/api-review.js';
import { companionError } from '../core/native-companion.js';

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
  let settingsWrite = Promise.resolve(true);
  const closeQueue = [];
  const answers = new Map(), instructions = new Map();
  const node = (tag, text, className = '') => {
    const element = doc.createElement(tag); if (text !== undefined) element.textContent = text;
    if (className) element.className = className; return element;
  };
  const message = text => { $('api-status').textContent = text; };
  const providerLabel = provider => Object.hasOwn(API_PROVIDERS, provider) ? API_PROVIDERS[provider].label : 'Unsupported service';
  const destinationLabel = selected => `${selected.connection.label} → ${providerLabel(selected.connection.provider)} → ${selected.model}`;
  const saveWarning = 'Connection choices could not be remembered. They still work for this session.';
  function persist() {
    const value = cleanApiSettings(settings);
    settingsWrite = settingsWrite.then(async () => {
      try { await storage?.set({ [SETTINGS_KEY]: value }); return true; }
      catch { return false; }
    });
    return settingsWrite;
  }
  function persistChoice() {
    const cycle = openCycle, write = persist();
    void write.then(saved => {
      if (!saved && !disposed && write === settingsWrite && cycle === openCycle && $('api-dialog').open && !operation) message(saveWarning);
    });
  }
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
      for (const item of connections) { const option = node('option', `${item.label} · ${providerLabel(item.provider)}`); option.value = item.id; select.append(option); }
      select.value = selected;
    };
    if (connectionsLoaded && !connections.some(item => item.id === settings.defaultConnectionId)) settings.defaultConnectionId = connections[0]?.id ?? '';
    fill($('api-connection'), settings.defaultConnectionId, false);
    $('api-connection-field').hidden = !connections.length;
    $('api-connection').disabled = Boolean(operation);
    $('api-stage').disabled = Boolean(operation);
    $('api-remove').disabled = !settings.defaultConnectionId || Boolean(operation);
    $('api-edit').disabled = !settings.defaultConnectionId || Boolean(operation);
    for (const stage of STAGES) {
      if (connectionsLoaded && !connections.some(item => item.id === settings.overrides[stage].connectionId)) settings.overrides[stage].connectionId = '';
      fill($(`api-${stage}-connection`), settings.overrides[stage].connectionId, true);
      $(`api-${stage}-model`).value = settings.overrides[stage].model;
      $(`api-${stage}-connection`).disabled = Boolean(operation);
      $(`api-${stage}-model`).disabled = Boolean(operation);
    }
    const selected = destination();
    $('api-destination').textContent = selected ? destinationLabel(selected) : connectionsLoaded ? 'No service connected. Basic review is ready to use.' : 'Choose Check connection setup to read this computer’s saved connections.';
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
  function invalidate() {
    preview = null; currentOptions = null; session.clear();
    $('api-send').disabled = true;
    $('api-share').hidden = true;
    $('api-choices').hidden = false;
    for (const id of ['api-shared-draft', 'api-shared-input', 'api-shared-policy']) $(id).value = '';
    clearResult();
  }
  function busy(value) {
    $('api-stop').hidden = !value; $('api-send').disabled = value || !preview;
    renderChoices();
  }
  function focusChoices() {
    if ($('api-dialog').open) ($('api-preview').disabled ? $('api-check') : $('api-preview')).focus();
  }
  function begin(action) {
    const pending = operation = { action, controller: new AbortController() };
    busy(true);
    $('api-stop').focus();
    return pending;
  }
  function isActive(pending) {
    return operation === pending && !disposed && $('api-dialog').open && !pending.controller.signal.aborted;
  }
  function finish(pending, target) {
    if (!isActive(pending)) return;
    operation = null;
    busy(false);
    if (target) target.focus();
    else focusChoices();
  }
  function connectionFailure(error) {
    const code = error?.code;
    if (code === 'cancelled') return 'Connection setup was cancelled. You can check your saved connections or try again.';
    if (code === 'timeout') return 'The companion took too long. Check connection setup to confirm any changes.';
    return companionError(code).message;
  }
  async function updateConnections(data, pending, success) {
    if (!isActive(pending)) return;
    statusData(data);
    const saved = await persist();
    if (isActive(pending)) message(success() + (saved ? '' : ` ${saveWarning}`));
  }
  async function connect(action, connectionId) {
    if (operation || !$('api-dialog').open) return;
    invalidate();
    const pending = begin(action), { signal } = pending.controller;
    message(action === 'configure' ? 'Opening the companion’s connection window. Enter the key there.' : 'Checking this computer’s companion. No model request is sent.');
    try {
      // Called from a deliberate button action; permission is never requested during startup.
      const granted = await client.requestAccess();
      if (!isActive(pending)) return;
      if (!granted) { message('Companion access was not allowed. Basic review still works.'); return; }
      const data = action === 'configure' ? await client.configure(connectionId ? { connectionId } : {}, { signal }) : await client.status({ signal });
      await updateConnections(data, pending, () => {
        if (action === 'configure') return 'Connection settings saved on this computer. Choose a task, then preview the request.';
        return connections.length ? 'Saved connections found. Choose a task, then preview the request.' : 'Companion ready. Choose Add a connection to enter your key in its window.';
      });
    } catch (error) { if (isActive(pending)) message(connectionFailure(error)); }
    finally { finish(pending); }
  }
  function showPreview() {
    if (operation) return;
    clearResult();
    try {
      if ($('api-stage').value === 'rewrite' && !canRewrite()) throw new Error('Build a current revised prompt and resolve its flagged conflicts first. Then ask for better wording.');
      currentOptions = options(); preview = session.preview(currentOptions);
      $('api-share-destination').textContent = `${preview.destination.label} · ${providerLabel(preview.destination.provider)} · ${preview.destination.model}`;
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
    if (!preview || operation || !$('api-dialog').open) return;
    const source = { preview, options: currentOptions };
    if (!isCurrent(source)) { backToChoices('Your draft, details or connection changed. Preview the request again before sending.'); return; }
    if (source.preview.destination.stage === 'rewrite' && !canRewrite()) { backToChoices('Check your revised prompt before asking for new wording.'); return; }
    const pending = begin('send');
    let focusTarget;
    message('Requesting optional AI help… Your draft is unchanged.');
    try {
      const outcome = await session.send(source.preview, { current: options, confirmed: true, signal: pending.controller.signal });
      if (!isActive(pending)) return;
      if (outcome.usage) renderUsage(outcome.usage);
      else if (outcome.sent) markUsageUncertain();
      const current = isCurrent(source);
      if (!current || outcome.status !== 'suggestion') {
        const notice = !current ? 'Your inputs changed while waiting. This reply was left out. Preview a new request when ready.'
          : outcome.message || 'No suggestion was available. Your draft is unchanged.';
        invalidate(); message(notice); return;
      }
      resultOptions = source; resultValue = outcome.value; resultId++; buildCards();
      preview = null; currentOptions = null;
      $('api-share').hidden = true; $('api-result').hidden = false;
      message(`An AI suggestion is ready. Read each point and keep only what helps.${outcome.servedModel ? ` Service-reported model: ${outcome.servedModel}.` : ' The actual backend model was not independently verified.'}`);
      focusTarget = renderCard();
    } catch {
      if (isActive(pending)) { invalidate(); markUsageUncertain(); message('The AI request could not finish. Your draft is unchanged. It was not retried.'); }
    } finally { finish(pending, focusTarget); }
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
    const heading = node('h3', title); heading.tabIndex = -1; host.append(heading);
    if (card.type === 'question') {
      if (card.why) host.append(node('p', card.why, 'helper'));
      const label = node('label', 'Your answer'); label.htmlFor = 'api-point-answer';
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
        if (!isCurrent(resultOptions) || !canRewrite()) { backToChoices('Your preview needs attention. Check it before asking for new wording.'); return; }
        const focusTarget = onRewrite(card.text);
        if (focusTarget === false) { backToChoices('Your preview needs attention. Check it before asking for new wording.'); return; }
        invalidate(); message('Put in the editable preview. Check it, then choose Use or Copy in the main flow.'); close(focusTarget);
      }); host.append(apply);
    } else host.append(node('p', card.text));
    $('api-keep').hidden = !cards.some(item => item.type === 'question' || item.type === 'suggestion');
    return heading;
  }
  function keepDetails() {
    if (!isCurrent(resultOptions)) { backToChoices('Your inputs changed. Ask for fresh feedback before keeping its details.'); return; }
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
    const focusTarget = onKeepDetails({ answers: keptAnswers, suggestions: keptInstructions });
    invalidate(); message('Kept your selections for this draft.'); close(focusTarget);
  }
  function markUsageUncertain() {
    $('api-usage').textContent = 'The usage display needs another check after this attempt. Failed or stopped requests may still cost money.';
  }
  function clear() {
    operation?.controller.abort();
    operation = null;
    invalidate(); busy(false);
    message('Choose a connection and task, then preview the request.');
  }
  function stop() {
    const action = operation?.action;
    if (!action) return;
    clear();
    if (action === 'send') {
      markUsageUncertain();
      message('Stopped waiting. A request already sent may still be billed. Your draft is unchanged.');
    } else if (action === 'status') message('Connection check stopped. Choose Check connection setup when ready.');
    else message('Stopped waiting for the companion. Check connection setup to confirm any changes.');
  }
  function backToChoices(notice) {
    if (operation) stop();
    else invalidate();
    if (notice) message(notice);
    focusChoices();
  }
  async function open(event) {
    if (disposed) return;
    if (!$('api-dialog').open && operation) stop();
    opener = event?.currentTarget ?? doc.activeElement;
    const cycle = ++openCycle;
    loadPromise ??= (async () => {
      try {
        const saved = await storage?.get(SETTINGS_KEY);
        if (!disposed) settings = cleanApiSettings(saved?.[SETTINGS_KEY]);
      } catch {}
      if (!disposed) renderChoices();
    })();
    await loadPromise;
    if (disposed || cycle !== openCycle) return;
    if (!$('api-dialog').open) $('api-dialog').showModal();
    $('api-title').focus();
  }
  function close(focusTarget = opener) {
    if (!$('api-dialog').open) return;
    stop();
    closeQueue.push({ cycle: openCycle, opener, focusTarget });
    $('api-dialog').close();
  }
  const visible = element => {
    if (!element?.focus || element.isConnected === false || element.disabled) return false;
    for (let current = element; current; current = current.parentElement) if (current.hidden) return false;
    return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
  };
  $('api-open').addEventListener('click', open);
  $('api-close').addEventListener('click', () => close());
  $('api-dialog').addEventListener('cancel', event => { event.preventDefault(); close(); });
  $('api-dialog').addEventListener('close', () => {
    const closed = closeQueue.shift() ?? { cycle: openCycle, opener };
    if (closed.cycle !== openCycle || $('api-dialog').open) return;
    stop();
    [closed.focusTarget, closed.opener, $('api-open')].find(visible)?.focus();
  });
  $('api-connect').addEventListener('click', () => connect('configure'));
  $('api-edit').addEventListener('click', () => connect('configure', settings.defaultConnectionId));
  $('api-check').addEventListener('click', () => connect('status'));
  $('api-remove').addEventListener('click', async () => {
    if (!settings.defaultConnectionId || operation || !$('api-dialog').open) return;
    const connectionId = settings.defaultConnectionId;
    invalidate();
    const pending = begin('remove'), { signal } = pending.controller;
    message('Removing the saved connection from this computer.');
    try {
      const data = await client.remove(connectionId, { signal });
      await updateConnections(data, pending, () => 'Saved connection removed from this computer. You can revoke the key in the provider account.');
    } catch (error) { if (isActive(pending)) message(connectionFailure(error)); }
    finally { finish(pending); }
  });
  $('api-connection').addEventListener('change', () => { settings.defaultConnectionId = $('api-connection').value; invalidate(); renderChoices(); persistChoice(); });
  $('api-stage').addEventListener('change', () => { invalidate(); renderChoices(); message('Choose Preview request to see what this task will share.'); });
  $('api-advanced-button').addEventListener('click', () => { advanced = !advanced; $('api-advanced').hidden = !advanced; $('api-advanced-button').setAttribute('aria-expanded', String(advanced)); });
  for (const stage of STAGES) for (const field of ['connection', 'model']) $(`api-${stage}-${field}`).addEventListener(field === 'model' ? 'input' : 'change', () => {
    settings.overrides[stage] = { connectionId: $(`api-${stage}-connection`).value, model: $(`api-${stage}-model`).value };
    invalidate(); $('api-destination').textContent = destination() ? destinationLabel(destination()) : 'Choose a connected service'; persistChoice();
  });
  $('api-preview').addEventListener('click', showPreview); $('api-send').addEventListener('click', send);
  $('api-share-back').addEventListener('click', () => backToChoices(operation ? undefined : 'Choose a task, then preview the request when ready.'));
  $('api-stop').addEventListener('click', () => { stop(); focusChoices(); });
  $('api-result-back').addEventListener('click', () => backToChoices('Choose another task or connection, then preview a new request.'));
  $('api-inspect').addEventListener('click', () => { $('api-shared-details').hidden = !$('api-shared-details').hidden; $('api-inspect').setAttribute('aria-expanded', String(!$('api-shared-details').hidden)); });
  $('api-back').addEventListener('click', () => { if (point > 0) { point--; renderCard()?.focus(); } });
  $('api-next').addEventListener('click', () => { if (point < cards.length - 1) { point++; renderCard()?.focus(); } });
  $('api-keep').addEventListener('click', keepDetails);
  $('api-extension-id').value = globalThis.chrome?.runtime?.id ?? 'Load this extension in Chrome to see its ID';
  for (const stage of API_STAGES) { const option = node('option', stage.label); option.value = stage.id; $('api-stage').append(option); }
  renderChoices();
  return { open, clear,
    dispose: () => { disposed = true; clear(); },
    invalidateIfChanged: () => {
      const source = preview ?? resultOptions?.preview;
      if (source && !isCurrent({ preview: source })) {
        const notice = 'Your draft or details changed. Preview a fresh request when ready.';
        if (operation?.action === 'send') {
          stop(); message(`${notice} A request already sent may still be billed.`); focusChoices();
        } else backToChoices(notice);
      }
    },
  };
}
