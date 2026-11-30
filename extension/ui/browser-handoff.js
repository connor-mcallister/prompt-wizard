import { CHAT_DESTINATIONS, chatDestination, openBrowserChat } from '../core/browser-handoff.js';

/** Deliberate clipboard + browser handoff. Keeps no prompt history or settings. */
export function createBrowserHandoff({ document: doc = globalThis.document, getPreview,
  copyText = text => globalThis.navigator.clipboard.writeText(text), openSite = openBrowserChat,
  onStatus = () => {}, returnFallback = null } = {}) {
  const $ = id => doc.getElementById(id);
  const dialog = $('handoff-dialog'), service = $('handoff-service'), launch = $('handoff-copy-open');
  const openOnly = $('handoff-open-site'), manual = $('handoff-manual'), manualText = $('handoff-manual-text');
  const trigger = $('handoff-open'), closeButton = $('handoff-close'), notice = $('handoff-status');
  let source = null, fallback = null, busy = false, pendingCopy = null, epoch = 0, cycle = 0, opener = null;
  const closing = [];
  const valid = state => Boolean(state?.candidate && state.usable && typeof state.text === 'string' && state.text.trim());
  const read = () => {
    const state = getPreview?.() ?? {};
    return { text: typeof state.text === 'string' ? state.text : '', usable: state.usable === true, candidate: state.candidate ?? null };
  };
  const same = (a, b) => valid(a) && valid(b) && a.candidate === b.candidate && a.text === b.text;
  const visible = element => {
    if (!element || element.isConnected === false || element.disabled) return false;
    for (let current = element; current; current = current.parentElement) if (current.hidden) return false;
    return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
  };
  const message = text => { if (notice.textContent !== text) notice.textContent = text; };
  const clearFallback = () => { fallback = null; manualText.value = ''; manual.hidden = true; openOnly.hidden = true; };
  const retire = () => { epoch++; busy = false; clearFallback(); };
  const destination = () => chatDestination(service.value);
  const current = (ticket, state, id) => ticket === epoch && dialog.open && same(state, read()) && service.value === id;
  const nextStep = label => `In ${label}, sign in if asked. Choose New chat if needed, paste your prompt, and send it when you are ready.`;

  function render() {
    const target = destination(), ready = valid(read());
    trigger.disabled = !ready;
    launch.disabled = busy || Boolean(pendingCopy) || !ready || !target;
    service.disabled = busy;
    launch.textContent = pendingCopy && !busy ? 'Finishing earlier copy…' : target ? `Copy & open ${target.label}` : 'Copy & open chat';
    $('handoff-destination').textContent = target ? `${target.url} · A service choice does not select a specific model or guarantee availability.` : 'Choose where to continue. Your account controls the available models.';
    openOnly.textContent = target ? `Open ${target.label} after copying` : 'Open site after copying';
    openOnly.hidden = !fallback;
    openOnly.disabled = busy || Boolean(pendingCopy) || !target || !same(fallback, read()) || fallback.id !== target.id;
  }

  function sync() {
    const latest = read();
    trigger.disabled = !valid(latest);
    if (!dialog.open) return;
    if (!latest.candidate) { close(false); return; }
    if (!same(source, latest)) {
      retire(); source = latest;
      message(valid(latest) ? 'The preview changed. Copy the current preview before opening another chat.'
        : 'This preview needs attention. Close this window and resolve the notice beside the preview, then try again.');
    }
    render();
  }

  function open(requestedOpener = null) {
    const latest = read();
    if (!valid(latest)) { onStatus('Build a current, usable revision before opening an AI chat.'); sync(); return false; }
    if (dialog.open) { sync(); service.focus(); return true; }
    retire(); cycle++; source = latest;
    const candidate = requestedOpener ?? doc.activeElement;
    opener = candidate && !dialog.contains(candidate) ? candidate : trigger;
    message('Choose a service. Copy & open copies this exact preview and opens its website; paste and send there yourself.');
    render(); dialog.showModal(); service.focus(); return true;
  }

  function close(restoreFocus = true) {
    if (!dialog.open) { retire(); source = null; return false; }
    closing.push({ restoreFocus, opener, cycle });
    retire(); source = null; dialog.close(); return true;
  }

  function changed(ticket, openingStarted = false) {
    if (ticket !== epoch || !dialog.open) return;
    retire(); source = read(); render();
    message(openingStarted ? 'The preview or selected service changed. Copy the current preview before opening another chat.'
      : 'The preview or selected service changed while copying. Nothing was opened. Try again with the current preview.');
  }

  async function openPrepared(ticket, state, target, copied) {
    if (!current(ticket, state, target.id)) { changed(ticket); return false; }
    message(copied ? `Copied. Opening ${target.label}…` : `Opening ${target.label}…`);
    try { await openSite(target.id); }
    catch {
      if (!current(ticket, state, target.id)) { changed(ticket, true); return false; }
      busy = false; fallback = { ...state, id: target.id, copied };
      message(copied ? `Your prompt was copied, but ${target.label} could not open. Try opening it again below, or use the website address shown above.`
        : `${target.label} could not open. You can retry below or use the website address shown above.`);
      render(); return false;
    }
    if (!current(ticket, state, target.id)) { changed(ticket, true); return true; }
    busy = false; clearFallback(); render();
    message(`${copied ? 'Prompt copied. ' : ''}${nextStep(target.label)}`);
    onStatus(`${target.label} opened in a browser tab. ${nextStep(target.label)}`);
    return true;
  }

  async function copyAndOpen() {
    if (busy || pendingCopy || !dialog.open) return false;
    const latest = read(), target = destination();
    if (!valid(latest) || !target) { sync(); return false; }
    retire(); source = latest; busy = true;
    const ticket = epoch;
    // Retiring the UI cannot cancel a clipboard write already sent to Chrome.
    // Keep this lock across close/reopen and input changes until it settles, so
    // an older write cannot overwrite a later handoff from this controller.
    const write = {}; pendingCopy = write;
    render(); message('Copying your preview…');
    try { await copyText(latest.text); }
    catch {
      if (!current(ticket, latest, target.id)) { changed(ticket); return false; }
      busy = false; fallback = { ...latest, id: target.id, copied: false };
      manualText.value = latest.text; manual.hidden = false; render();
      message('Clipboard access was unavailable. Copy the selected text with Ctrl+C or ⌘C, then open the site below. Nothing has been opened or submitted.');
      manualText.focus(); manualText.select(); return false;
    }
    finally {
      if (pendingCopy === write) { pendingCopy = null; render(); }
    }
    if (!current(ticket, latest, target.id)) { changed(ticket); return false; }
    return openPrepared(ticket, latest, target, true);
  }

  async function openAfterCopy() {
    if (busy || pendingCopy || !dialog.open || !fallback) return false;
    const latest = read(), target = destination(), prepared = fallback;
    if (!target || prepared.id !== target.id || !same(prepared, latest)) { sync(); return false; }
    busy = true; const ticket = ++epoch; render();
    return openPrepared(ticket, latest, target, prepared.copied);
  }

  const option = (label, value) => { const item = doc.createElement('option'); item.textContent = label; item.value = value; return item; };
  service.replaceChildren(option('Choose a service', ''), ...CHAT_DESTINATIONS.map(item => option(item.label, item.id)));
  service.value = '';
  service.addEventListener('change', () => { retire(); source = read(); render(); message('Copy & open uses the current preview. Paste and send it on the selected website when ready.'); });
  trigger.addEventListener('click', () => open(trigger));
  launch.addEventListener('click', copyAndOpen);
  openOnly.addEventListener('click', openAfterCopy);
  closeButton.addEventListener('click', () => close());
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', () => {
    const ended = closing.shift() ?? { restoreFocus: true, opener, cycle };
    if (dialog.open || ended.cycle !== cycle) return;
    retire(); source = null; opener = null; message('');
    const alternate = typeof returnFallback === 'function' ? returnFallback() : returnFallback;
    const target = visible(ended.opener) ? ended.opener : visible(alternate) ? alternate : null;
    if (ended.restoreFocus) target?.focus({ preventScroll: true });
  });
  render();
  return { open, close, sync, clear: () => close(false), copyAndOpen, openAfterCopy };
}
