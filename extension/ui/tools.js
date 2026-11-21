/** Optional tools share their existing controls; changing panes never changes data. */
export function createToolsDialog({ dialog, menu, title, back, closeButton, panes = [], buttons = [], returnFallback, document: doc = globalThis.document }) {
  const sections = Array.from(panes), choices = Array.from(buttons);
  const byId = new Map(sections.map(pane => [pane.dataset.toolPane, pane]));
  const choiceById = new Map(choices.map(button => [button.dataset.tool, button]));
  let opener = null;
  let cycle = 0;
  const pendingCloses = [];
  const unavailable = button => !button || button.disabled || button.getAttribute?.('aria-disabled') === 'true';
  const visible = element => {
    if (!element || element.isConnected === false || element.disabled) return false;
    for (let parent = element; parent; parent = parent.parentElement) if (parent.hidden) return false;
    return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
  };
  const menuTarget = () => choices.find(button => !unavailable(button) && visible(button)) ?? closeButton;
  const paneTarget = pane => {
    pane.tabIndex = -1;
    if (pane.dataset.toolPane === 'details') {
      const first = Array.from(pane.querySelectorAll?.('button') ?? []).find(button => !unavailable(button) && visible(button));
      if (first) return first;
    }
    return pane;
  };
  const focusSelection = paneId => (paneId == null ? menuTarget() : paneTarget(byId.get(paneId)))?.focus({ preventScroll: true });
  const allowed = paneId => paneId == null || byId.has(paneId) && !unavailable(choiceById.get(paneId));

  function select(paneId = null) {
    if (!allowed(paneId)) return false;
    for (const pane of sections) pane.hidden = pane.dataset.toolPane !== paneId;
    menu.hidden = paneId != null;
    back.hidden = paneId == null;
    const choice = choiceById.get(paneId);
    title.textContent = paneId == null ? 'Optional tools'
      : (choice.querySelector?.('strong')?.textContent ?? choice.textContent).trim() || 'Optional tools';
    return true;
  }

  function open(paneId = null, requestedOpener = null) {
    if (!allowed(paneId)) return false;
    if (!dialog.open) {
      cycle++;
      const candidate = requestedOpener ?? doc?.activeElement;
      opener = candidate && !dialog.contains(candidate) ? candidate : null;
    }
    select(paneId);
    if (!dialog.open) dialog.showModal();
    focusSelection(paneId);
    return true;
  }

  function close(restoreFocus = true) {
    if (!dialog.open) return false;
    // Native close events are queued. Capture this close's policy and opener so
    // a later event cannot steal focus after the caller navigates or reopens.
    pendingCloses.push({ restore: restoreFocus, opener, cycle });
    dialog.close();
    return true;
  }

  dialog.addEventListener('close', () => {
    const closing = pendingCloses.shift() ?? { restore: true, opener, cycle };
    if (dialog.open || closing.cycle !== cycle) return;
    opener = null;
    if (!closing.restore) return;
    let target = visible(closing.opener) ? closing.opener : null;
    if (!target) {
      const fallback = typeof returnFallback === 'function' ? returnFallback() : returnFallback;
      if (visible(fallback)) target = fallback;
    }
    target?.focus({ preventScroll: true });
  });
  back.addEventListener('click', () => { select(); focusSelection(null); });
  closeButton.addEventListener('click', () => close());
  for (const button of choices) button.addEventListener('click', () => {
    const paneId = button.dataset.tool;
    if (select(paneId)) focusSelection(paneId);
  });
  select();
  return { open, select, close };
}
