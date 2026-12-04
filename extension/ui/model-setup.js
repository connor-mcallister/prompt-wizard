/** Optional model setup is independent of the prompt and review session. */
export function createModelSetup({
  dialog, openButton, closeButton, statusSummary,
  models = [{ id: 'classifier' }, { id: 'writing' }], manager,
  onInstalled = () => {}, onRemoved = () => {}, document: doc = globalThis.document,
} = {}) {
  const heading = doc.getElementById('model-setup-title');
  const entries = models.filter(model => ['classifier', 'writing'].includes(model.id)).map(model => ({
    id: model.id, status: 'checking', source: null, message: '', operation: null, check: 0,
    heading: doc.getElementById(`setup-${model.id}-title`),
    statusNode: doc.getElementById(`setup-${model.id}-status`),
    detail: doc.getElementById(`setup-${model.id}-detail`),
    progress: doc.getElementById(`setup-${model.id}-progress`),
    install: doc.getElementById(`setup-${model.id}-install`),
    cancel: doc.getElementById(`setup-${model.id}-cancel`),
    remove: doc.getElementById(`setup-${model.id}-remove`),
  }));
  let cycle = 0, opener = null;
  const pendingCloses = [];
  const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  const visible = element => {
    if (!element || element.isConnected === false || element.disabled) return false;
    for (let current = element; current; current = current.parentElement) if (current.hidden) return false;
    return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
  };
  const notify = (callback, id) => {
    try { Promise.resolve(callback(id)).catch(error => console.error('Model setup callback failed:', error)); }
    catch (error) { console.error('Model setup callback failed:', error); }
  };
  const formatBytes = value => `${Math.max(0, Number(value) || 0) / 1048576 < 10
    ? (Math.max(0, Number(value) || 0) / 1048576).toFixed(1)
    : Math.round(Math.max(0, Number(value) || 0) / 1048576)} MB`;

  function render(entry) {
    const focused = doc.activeElement;
    const busy = Boolean(entry.operation);
    const downloading = ['downloading', 'verifying', 'cancelling'].includes(entry.status);
    const installed = entry.status === 'installed';
    entry.install.hidden = installed || busy;
    entry.install.disabled = busy || ['checking', 'unavailable'].includes(entry.status);
    text(entry.install, entry.status === 'error' || entry.status === 'cancelled' ? 'Try again' : 'Download');
    entry.cancel.hidden = !downloading;
    entry.cancel.disabled = entry.status === 'cancelling';
    entry.remove.hidden = !installed || entry.source !== 'browser';
    entry.remove.disabled = busy;
    entry.progress.hidden = !downloading;
    if (entry.status !== 'downloading' || !entry.totalBytes) entry.progress.removeAttribute('value');
    else {
      entry.progress.max = entry.totalBytes;
      entry.progress.value = Math.min(entry.receivedBytes ?? 0, entry.totalBytes);
    }
    let message = entry.message;
    if (!message) message = {
      checking: 'Checking this device…', missing: 'Not downloaded · optional',
      downloading: 'Downloading model files…', verifying: 'Checking the download…',
      cancelling: 'Stopping the download…', cancelled: 'Download stopped. You can try again.',
      removing: 'Removing this download…', error: 'The download could not finish. Try again.',
      unavailable: 'Browser downloads are unavailable here. Basic review still works.',
      installed: entry.source === 'browser' ? 'Downloaded · ready to try' : 'Project files found · ready to try',
    }[entry.status] ?? 'Not downloaded · optional';
    if (entry.status === 'downloading' && entry.receivedBytes > 0) {
      message = entry.totalBytes
        ? `Downloading… ${formatBytes(entry.receivedBytes)} of ${formatBytes(entry.totalBytes)}`
        : `Downloading… ${formatBytes(entry.receivedBytes)}`;
    }
    text(entry.statusNode, message);
    text(entry.detail, installed
      ? entry.id === 'classifier'
        ? 'Back at your draft, tick “Also suggest the task with the local model”, then choose Review.'
        : 'Review your draft and build a preview, then open “Suggest better wording”.'
      : entry.status === 'unavailable'
        ? 'Open the installed Chrome extension to use guided setup.'
        : 'You can keep using the ordinary review while this optional feature is unavailable.');
    const count = entries.filter(item => item.status === 'installed').length;
    text(statusSummary, entries.some(item => item.operation)
      ? 'Local AI helper setup is in progress. Keep this wizard tab open.'
      : count ? `${count} of ${entries.length} local AI helpers available.`
        : 'Local AI helpers can be added whenever you want.');
    if (dialog.open && [entry.install, entry.cancel, entry.remove].includes(focused) && !visible(focused)) {
      (visible(entry.cancel) ? entry.cancel : entry.heading).focus();
    }
  }

  function applyStatus(entry, result) {
    entry.status = ['installed', 'missing', 'unavailable', 'error'].includes(result?.status) ? result.status : 'missing';
    entry.source = result?.source ?? null;
    entry.message = result?.message ?? '';
    render(entry);
  }

  async function refresh() {
    await Promise.all(entries.map(async entry => {
      if (entry.operation) return;
      const check = ++entry.check;
      try {
        const current = await manager.getStatus(entry.id);
        if (entry.check === check && !entry.operation) applyStatus(entry, current);
      } catch {
        if (entry.check === check && !entry.operation) applyStatus(entry, { status: 'unavailable' });
      }
    }));
  }

  async function install(entry) {
    if (entry.operation || ['installed', 'checking', 'unavailable'].includes(entry.status)) return;
    const controller = new AbortController();
    const operation = entry.operation = { controller, type: 'install' };
    entry.check++; entry.status = 'downloading'; entry.message = ''; entry.receivedBytes = 0; entry.totalBytes = null;
    render(entry);
    try {
      await manager.install(entry.id, { signal: controller.signal, onProgress: progress => {
        if (entry.operation !== operation || controller.signal.aborted) return;
        entry.status = progress?.status === 'verifying' ? 'verifying' : 'downloading';
        entry.receivedBytes = Number(progress?.receivedBytes) || 0;
        entry.totalBytes = Number(progress?.totalBytes) > 0 ? Number(progress.totalBytes) : null;
        render(entry);
      } });
      if (entry.operation !== operation) return;
      const current = await manager.getStatus(entry.id);
      if (entry.operation !== operation) return;
      if (current?.status === 'installed') {
        entry.operation = null;
        applyStatus(entry, current); notify(onInstalled, entry.id);
      } else if (controller.signal.aborted) {
        entry.operation = null;
        entry.status = 'cancelled'; entry.message = ''; render(entry);
      } else throw new Error('The download could not be confirmed. Please try again.');
    } catch (error) {
      if (entry.operation !== operation) return;
      const cancelled = controller.signal.aborted || error?.name === 'AbortError' || error?.code === 'CANCEL_TOO_LATE';
      if (cancelled) {
        // Cancel can race the final ready-marker write. Use the actual saved
        // state so a completed download stays discoverable and removable.
        let current;
        try { current = await manager.getStatus(entry.id); } catch {}
        if (entry.operation !== operation) return;
        if (current?.status === 'installed') {
          entry.operation = null; applyStatus(entry, current); notify(onInstalled, entry.id); return;
        }
        if (current?.status !== 'missing') {
          entry.operation = null; entry.status = 'error';
          entry.message = 'Chrome could not check whether the download was saved. Close and reopen setup to check again.';
          render(entry); return;
        }
      }
      entry.operation = null;
      entry.status = cancelled ? 'cancelled' : 'error';
      entry.message = entry.status === 'cancelled' ? '' : error?.userMessage ?? error?.message ?? 'The download could not finish. Check your connection and try again.';
      render(entry);
    }
  }

  async function remove(entry) {
    if (entry.operation || entry.status !== 'installed' || entry.source !== 'browser') return;
    const operation = entry.operation = { type: 'remove' };
    entry.check++; entry.status = 'removing'; entry.message = ''; render(entry);
    try {
      await manager.remove(entry.id);
      if (entry.operation !== operation) return;
      const current = await manager.getStatus(entry.id);
      if (entry.operation !== operation) return;
      if (current?.status === 'installed' && current.source === 'browser') throw new Error('The download is still stored. Try Remove download again.');
      entry.operation = null; applyStatus(entry, current); notify(onRemoved, entry.id);
    } catch (error) {
      if (entry.operation !== operation) return;
      let current;
      try { current = await manager.getStatus(entry.id); } catch { current = { status: 'error' }; }
      if (entry.operation !== operation) return;
      entry.operation = null; applyStatus(entry, current);
      entry.message = error?.userMessage ?? error?.message ?? 'The download could not be removed. Try again.';
      render(entry);
      if (current?.status === 'missing') notify(onRemoved, entry.id);
    }
  }

  function open(requestedOpener = openButton, featureId = null) {
    if (!dialog.open) {
      cycle++;
      opener = requestedOpener && !dialog.contains(requestedOpener) ? requestedOpener : null;
      dialog.showModal();
    }
    const target = entries.find(entry => entry.id === featureId)?.heading ?? heading;
    target.focus({ preventScroll: true });
    if (featureId) target.scrollIntoView?.({ block: 'center', behavior: 'auto' });
    void refresh();
  }
  function close(restoreFocus = true) {
    if (!dialog.open) return false;
    pendingCloses.push({ restoreFocus, opener, cycle }); dialog.close(); return true;
  }
  openButton.addEventListener('click', () => open(openButton));
  closeButton.addEventListener('click', () => close());
  dialog.addEventListener('close', () => {
    const closing = pendingCloses.shift() ?? { restoreFocus: true, opener, cycle };
    if (dialog.open || closing.cycle !== cycle) return;
    opener = null;
    if (!closing.restoreFocus) return;
    (visible(closing.opener) ? closing.opener : visible(openButton) ? openButton : null)?.focus({ preventScroll: true });
  });
  for (const entry of entries) {
    entry.install.addEventListener('click', () => { void install(entry); });
    entry.cancel.addEventListener('click', () => {
      if (entry.operation?.type !== 'install') return;
      entry.operation.controller.abort(); entry.status = 'cancelling'; entry.message = ''; render(entry);
    });
    entry.remove.addEventListener('click', () => { void remove(entry); });
    render(entry);
  }
  return { open, close, refresh };
}
