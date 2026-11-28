import { TUTORIAL_KEY, TUTORIAL_STEPS, cleanTutorialPreference, tutorialPosition } from '../core/tutorial.js';

/** First-use invitation and replayable orientation. It has no prompt or model dependency. */
export function createTutorial({ document: doc = globalThis.document, window: win = globalThis.window,
  storage = globalThis.chrome?.storage?.local, canOffer = () => true } = {}) {
  const $ = id => doc.getElementById(id), dialog = $('tour-dialog');
  let mode = 'closed', index = -1, cycle = 0, disposed = false, didOffer = false;
  let pref = cleanTutorialPreference(), revision = 0, loadPromise = null, offering = false, writes = Promise.resolve();
  let storedCompleted = false;
  let opener = null, target = null, scrollOrigin = null, previousScrollBehavior = null;
  const closes = [];
  function visible(element) {
    if (!element || element.isConnected === false) return false;
    for (let current = element; current; current = current.parentElement) {
      if (current.hidden) return false;
      if (current.tagName === 'DETAILS' && !current.open) {
        const summary = current.querySelector?.('summary');
        if (!summary?.contains?.(element) && summary !== element) return false;
      }
    }
    return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
  }
  function otherDialog() { return [...doc.querySelectorAll('dialog[open]')].some(element => element !== dialog); }
  function viewport() {
    const view = win.visualViewport;
    return { left: view?.offsetLeft ?? 0, top: view?.offsetTop ?? 0,
      width: view?.width ?? win.innerWidth ?? 1024, height: view?.height ?? win.innerHeight ?? 768 };
  }
  function load() {
    if (!loadPromise) {
      const version = revision;
      loadPromise = (async () => {
        try {
          const saved = cleanTutorialPreference((await storage?.get(TUTORIAL_KEY))?.[TUTORIAL_KEY]);
          storedCompleted = saved.completed;
          if (version === revision) pref = saved;
        } catch {}
      })();
    }
    return loadPromise;
  }
  function remember(completed) {
    revision++; didOffer = true;
    pref = cleanTutorialPreference({ schemaVersion: 1, dismissed: true, completed: pref.completed || completed });
    const value = { ...pref };
    // Store only this preference. Drafts, progress, answers and usage never enter tour storage.
    writes = writes.then(async () => {
      await load();
      const saved = cleanTutorialPreference({ ...value, completed: value.completed || storedCompleted });
      storedCompleted = saved.completed;
      try { await storage?.set({ [TUTORIAL_KEY]: saved }); } catch {}
    });
  }
  function position() {
    if (mode === 'closed') return;
    if (mode === 'tour' && !visible(target)) {
      const step = TUTORIAL_STEPS[index];
      for (const [order, selector] of step.selectors.entries()) {
        const candidate = doc.querySelector(selector);
        if (!visible(candidate)) continue;
        target = candidate;
        $('tour-description').textContent = order > 0 && step.futureDescription ? step.futureDescription : step.description;
        break;
      }
    }
    const view = viewport(), rect = visible(target) ? target.getBoundingClientRect?.() : null;
    dialog.style.width = `${Math.max(1, Math.min(360, view.width - 32))}px`;
    $('tour-card').style.maxHeight = `${Math.max(80, view.height - 32)}px`;
    const size = $('tour-card').getBoundingClientRect?.() ?? { width: 360, height: 250 };
    const placed = tutorialPosition(rect, size, view);
    dialog.style.left = `${placed.left}px`; dialog.style.top = `${placed.top}px`;
    const spot = $('tour-highlight');
    // The clear area is clipped to the viewport; no oversized highlight causes page overflow.
    const left = Math.max(view.left + 4, (rect?.left ?? 0) - 5), top = Math.max(view.top + 4, (rect?.top ?? 0) - 5);
    const right = Math.min(view.left + view.width - 4, (rect?.right ?? (rect?.left ?? 0) + (rect?.width ?? 0)) + 5);
    const bottom = Math.min(view.top + view.height - 4, (rect?.bottom ?? (rect?.top ?? 0) + (rect?.height ?? 0)) + 5);
    spot.hidden = !rect || right <= left || bottom <= top;
    if (!spot.hidden) Object.assign(spot.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
  }
  function listen(add) {
    const action = add ? 'addEventListener' : 'removeEventListener';
    win[action]?.('resize', position); win[action]?.('scroll', position, true);
    win.visualViewport?.[action]?.('resize', position); win.visualViewport?.[action]?.('scroll', position);
  }
  function render() {
    const invite = mode === 'invite';
    $('tour-progress').textContent = invite ? 'WELCOME TO PROMPT WIZARD' : `Step ${index + 1} of ${TUTORIAL_STEPS.length}`;
    $('tour-start').hidden = !invite; $('tour-later').hidden = !invite;
    $('tour-back').hidden = invite; $('tour-next').hidden = invite; $('tour-skip').hidden = invite;
    $('tour-back').disabled = index <= 0;
    $('tour-next').textContent = index === TUTORIAL_STEPS.length - 1 ? 'Finish tour' : 'Next →';
    if (invite) {
      $('tour-title').textContent = 'A quick look around?';
      $('tour-description').textContent = 'See the main features in six short steps. You can skip at any time. Nothing in your draft will change.';
      target = doc.querySelector('.page-intro');
    } else {
      const step = TUTORIAL_STEPS[index]; let matched = -1;
      target = null;
      for (const [order, selector] of step.selectors.entries()) { const found = doc.querySelector(selector); if (visible(found)) { target = found; matched = order; break; } }
      $('tour-title').textContent = step.title;
      $('tour-description').textContent = matched > 0 && step.futureDescription ? step.futureDescription : step.description;
      if (visible(target)) target.scrollIntoView?.({ behavior: 'auto', block: 'center', inline: 'nearest' });
    }
    position(); $('tour-title').focus();
  }
  function open(nextMode, from) {
    if (disposed || otherDialog()) return false;
    if (mode === 'closed') {
      cycle++; opener = from && !dialog.contains?.(from) ? from : doc.activeElement;
      scrollOrigin = { top: win.scrollY ?? 0, left: win.scrollX ?? 0 };
      previousScrollBehavior = doc.documentElement?.style?.scrollBehavior ?? '';
      if (doc.documentElement?.style) doc.documentElement.style.scrollBehavior = 'auto';
      listen(true);
    }
    mode = nextMode; index = mode === 'tour' ? 0 : -1;
    if (!dialog.open) dialog.showModal();
    render(); return true;
  }
  function restoreFocus(element) {
    const fallback = $('quick-tour');
    const next = visible(element) && !element.disabled && element !== doc.body && !dialog.contains?.(element) ? element : visible(fallback) ? fallback : null;
    next?.focus();
  }
  function end(completed = false, { save = true, focus = true } = {}) {
    if (mode === 'closed') return;
    if (save) remember(completed);
    const closed = { cycle, opener, focus };
    mode = 'closed'; index = -1; target = null; $('tour-highlight').hidden = true; listen(false);
    if (scrollOrigin) win.scrollTo?.({ ...scrollOrigin, behavior: 'auto' });
    if (doc.documentElement?.style) doc.documentElement.style.scrollBehavior = previousScrollBehavior;
    if (dialog.open) { closes.push(closed); dialog.close(); }
    else if (focus) restoreFocus(opener);
  }
  function start(from) { void load(); return open('tour', from ?? $('quick-tour')); }
  function next() { if (mode !== 'tour') return; if (index >= TUTORIAL_STEPS.length - 1) end(true); else { index++; render(); } }
  function previous() { if (mode === 'tour' && index > 0) { index--; render(); } }
  function dismiss() { end(false); }
  async function offer() {
    if (offering || didOffer || disposed) return false;
    offering = true;
    try {
      await load();
      const active = doc.activeElement;
      if (disposed || pref.dismissed || mode !== 'closed' || otherDialog() || !canOffer() || (win.scrollY ?? 0) > 120
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName)) return false;
      didOffer = open('invite', $('quick-tour')); return didOffer;
    } finally { offering = false; }
  }
  $('quick-tour').addEventListener('click', () => start($('quick-tour')));
  $('tour-start').addEventListener('click', () => start());
  $('tour-later').addEventListener('click', dismiss); $('tour-close').addEventListener('click', dismiss); $('tour-skip').addEventListener('click', dismiss);
  $('tour-next').addEventListener('click', next); $('tour-back').addEventListener('click', previous);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => {
    const closed = closes.shift();
    if (closed) { if (closed.cycle === cycle && mode === 'closed' && !dialog.open && closed.focus) restoreFocus(closed.opener); }
    else if (!dialog.open && mode !== 'closed') end(false);
  });
  return { offer, start, next, previous, dismiss, getState: () => ({ mode, index }),
    dispose: () => { disposed = true; end(false, { save: false, focus: false }); },
  };
}
