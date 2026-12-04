/**
 * Protected, deliberate composer prefill. Adapted from the contributed fill.js
 * native-setter / insertText approach; draft preservation, two-phase approval,
 * cancellation, ambiguity refusal and full-text verification are added here.
 * Each export is injected independently by Chrome and must be self-contained.
 * State lives only in this extension's isolated world, never page storage.
 */
export async function prepareComposer(selectors, token, timeoutMs = 15000) {
  const fail = code => ({ ok: false, code });
  if (!Array.isArray(selectors) || !selectors.length || selectors.length > 20
    || selectors.some(value => typeof value !== 'string' || !value || value.length > 400)
    || typeof token !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(token)) return fail('INVALID_REQUEST');
  const key = Symbol.for('promptWizard.composerPrefill.v1');
  const registry = globalThis[key] ??= { active: null, cancelled: new Map() };
  for (const [id, until] of registry.cancelled) if (until < Date.now()) registry.cancelled.delete(id);
  if (registry.cancelled.has(token)) return fail('CANCELLED');
  // One prepared operation per document. Retire the prior operation completely.
  registry.active?.finish(fail('CANCELLED'));
  const duration = Number.isFinite(timeoutMs) ? Math.max(0, Math.min(15000, timeoutMs)) : 15000;
  const originalDocument = document, originalUrl = location.href;
  const visible = node => {
    if (!node?.isConnected || !(node instanceof HTMLTextAreaElement || node.isContentEditable)
      || node.disabled || node.readOnly || node.matches(':disabled')
      || node.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]')) return false;
    for (let parent = node; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.display === 'none' || ['hidden', 'collapse'].includes(style.visibility)
        || Number(style.opacity) === 0) return false;
    }
    const rects = [...node.getClientRects()];
    return rects.some(rect => {
      if (!(rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0
        && rect.top < innerHeight && rect.left < innerWidth)) return false;
      const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
      const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
      const surface = originalDocument.elementFromPoint(x, y);
      return surface === node || node.contains(surface);
    });
  };
  // innerText can add a second line break for the browser's <div><br></div>
  // blank-line representation. Read only this editor's text nodes, preserving
  // every space and explicit line boundary instead of collapsing whitespace.
  const richText = node => {
    const render = (parent, block = false) => {
      if (block && parent.childNodes.length === 1 && parent.firstChild.nodeName === 'BR') return '';
      const chunks = []; let inline = '';
      const flush = () => { if (inline !== '') { chunks.push(inline); inline = ''; } };
      for (const child of parent.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) inline += child.data;
        else if (child.nodeName === 'BR') inline += '\n';
        else if (['DIV', 'P'].includes(child.nodeName)) { flush(); chunks.push(render(child, true)); }
        else if (child.nodeType === Node.ELEMENT_NODE) inline += render(child);
      }
      flush(); return chunks.join('\n');
    };
    return render(node);
  };
  const read = node => node instanceof HTMLTextAreaElement ? node.value : richText(node);
  const empty = node => node instanceof HTMLTextAreaElement ? node.value === ''
    : node.textContent === '' && [...node.querySelectorAll('*')].every(child =>
      ['DIV', 'P', 'BR', 'SPAN'].includes(child.tagName) && child.getAttribute('contenteditable') !== 'false'
      && !child.matches('[role="img"],[role="button"],[data-attachment],[data-file],[aria-label]'));
  const find = () => {
    const nodes = new Set();
    for (const selector of selectors) {
      let matches;
      try { matches = originalDocument.querySelectorAll(selector); }
      catch { return { error: 'INVALID_REQUEST' }; }
      for (const node of matches) if (visible(node)) nodes.add(node);
    }
    if (nodes.size > 1) return { error: 'AMBIGUOUS_COMPOSER' };
    return { node: [...nodes][0] ?? null };
  };
  return new Promise(resolve => {
    const state = { token, selectors: JSON.stringify(selectors), node: null, phase: 'waiting',
      url: originalUrl, poll: null, deadline: null, expiry: null, verify: null,
      resolvePrepare: resolve, resolveCommit: null, visible, read, find, empty,
      unchanged: () => document === originalDocument && location.href === originalUrl,
      finish(result) {
        if (state.phase === 'done') return;
        state.phase = 'done';
        clearInterval(state.poll); clearTimeout(state.deadline); clearTimeout(state.expiry); clearTimeout(state.verify);
        for (const name of activityEvents) originalDocument.removeEventListener(name, activity, true);
        for (const name of navigationEvents) window.removeEventListener(name, navigated, true);
        if (registry.active === state) registry.active = null;
        state.node = null;
        state.resolvePrepare?.(result); state.resolvePrepare = null;
        state.resolveCommit?.(result); state.resolveCommit = null;
      }
    };
    const activityEvents = ['keydown', 'pointerdown', 'beforeinput', 'input', 'paste', 'drop', 'focusin'];
    const navigationEvents = ['pagehide', 'beforeunload', 'popstate', 'hashchange'];
    const activity = event => {
      // Ignore events emitted by our synchronous insert/focus, and synthetic
      // site events. Any real interaction during waiting/settling wins.
      if (event.isTrusted && state.phase !== 'writing') state.finish(fail('USER_INTERACTION'));
    };
    const navigated = () => state.finish(fail('PAGE_CHANGED'));
    registry.active = state;
    for (const name of activityEvents) originalDocument.addEventListener(name, activity, true);
    for (const name of navigationEvents) window.addEventListener(name, navigated, true);
    const probe = () => {
      if (state.phase !== 'waiting') return;
      if (!state.unchanged()) { state.finish(fail('PAGE_CHANGED')); return; }
      const result = find();
      if (result.error) { state.finish(fail(result.error)); return; }
      if (!result.node) return;
      // Whitespace, attachments and non-editable chips are existing content.
      // Empty paragraph/BR placeholders are the only rich-editor exception.
      if (!empty(result.node)) { state.finish(fail('NONEMPTY_COMPOSER')); return; }
      state.node = result.node; state.phase = 'ready';
      clearInterval(state.poll); clearTimeout(state.deadline);
      state.resolvePrepare?.({ ok: true, code: 'READY' }); state.resolvePrepare = null;
      // A disconnected wizard or lost worker must not leave listeners forever.
      state.expiry = setTimeout(() => state.finish(fail('CANCELLED')), 15000);
    };
    state.poll = setInterval(probe, 100);
    state.deadline = setTimeout(() => state.finish(fail('NO_COMPOSER')), duration);
    probe();
  });
}

/** Commit only the previously inspected empty composer, after wizard approval. */
export async function commitComposer(text, selectors, token) {
  const fail = code => ({ ok: false, code });
  const registry = globalThis[Symbol.for('promptWizard.composerPrefill.v1')];
  const state = registry?.active;
  if (!state || state.token !== token || registry.cancelled.has(token)) return fail('CANCELLED');
  if (typeof text !== 'string' || !text.trim() || text.length > 30000
    || !Array.isArray(selectors) || JSON.stringify(selectors) !== state.selectors) {
    state.finish(fail('INVALID_REQUEST')); return fail('INVALID_REQUEST');
  }
  if (state.phase !== 'ready') return fail('CANCELLED');
  const refuse = code => { const result = fail(code); state.finish(result); return result; };
  const box = state.node;
  const checkComposer = () => {
    if (state.phase === 'done') return 'CANCELLED';
    if (!state.unchanged()) return 'PAGE_CHANGED';
    const found = state.find();
    if (found.error) return found.error;
    if (found.node !== box || !state.visible(box)) return 'NO_COMPOSER';
    return state.empty(box) ? null : 'NONEMPTY_COMPOSER';
  };
  const beforeFocus = checkComposer();
  if (beforeFocus) return refuse(beforeFocus);
  // CRLF is normalized by textarea editing APIs. No other whitespace is ignored.
  const normalize = value => String(value ?? '').replace(/\r\n/g, '\n');
  const exact = () => state.unchanged() && state.node === box && box.isConnected
    && normalize(state.read(box)) === normalize(text);
  clearTimeout(state.expiry); state.expiry = null;
  state.phase = 'writing';
  try {
    box.focus();
    // Page focus handlers may synchronously restore a draft or replace the box.
    const afterFocus = checkComposer();
    if (afterFocus) return refuse(afterFocus);
    if (box instanceof HTMLTextAreaElement) {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (!setter) return refuse('NOT_ACCEPTED');
      setter.call(box, text);
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    } else {
      const selection = window.getSelection();
      if (!selection) return refuse('NOT_ACCEPTED');
      const range = document.createRange(); range.selectNodeContents(box);
      selection.removeAllRanges(); selection.addRange(range);
      let inserted = false;
      try { inserted = document.execCommand('insertText', false, text); } catch {}
      if (!inserted && !exact()) {
        // An editor handler can restore content, including a textless attachment,
        // or replace the composer while the insertion command is running.
        const beforeFallback = checkComposer();
        if (beforeFallback) return refuse(beforeFallback);
        box.textContent = text;
        box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      }
    }
    if (state.phase === 'done') return fail('CANCELLED');
    if (!exact()) return refuse('NOT_ACCEPTED');
    state.phase = 'verifying';
    return await new Promise(resolve => {
      state.resolveCommit = resolve;
      state.verify = setTimeout(() => {
        if (state.phase === 'done') return;
        const foundAgain = state.find();
        const result = !foundAgain.error && foundAgain.node === box && state.visible(box) && exact()
          ? { ok: true, code: 'FILLED' } : fail('NOT_ACCEPTED');
        state.finish(result);
      }, 250);
    });
  } catch { return refuse('NOT_ACCEPTED'); }
}

/** Cancel in-flight work, including cancellation that arrives before prepare. */
export function cancelComposer(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(token)) return { ok: false, code: 'INVALID_REQUEST' };
  const key = Symbol.for('promptWizard.composerPrefill.v1');
  const registry = globalThis[key] ??= { active: null, cancelled: new Map() };
  for (const [id, until] of registry.cancelled) if (until < Date.now()) registry.cancelled.delete(id);
  registry.cancelled.set(token, Date.now() + 60000);
  while (registry.cancelled.size > 16) registry.cancelled.delete(registry.cancelled.keys().next().value);
  if (registry.active?.token === token) registry.active.finish({ ok: false, code: 'CANCELLED' });
  return { ok: true, code: 'CANCELLED' };
}
