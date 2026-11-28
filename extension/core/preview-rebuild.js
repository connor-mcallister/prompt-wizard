/** Only changes made after generation need a rebuild confirmation. */
export function hasPreviewChanges(candidate) {
  return Boolean(candidate && typeof candidate.text === 'string' && typeof candidate.record?.text === 'string'
    && candidate.text !== candidate.record.text);
}

/**
 * Coordinates a single confirmation without storing prompts or changing source
 * state. Approval is valid only for the candidate/text that the person saw.
 */
export class PreviewRebuildGuard {
  constructor({ getCandidate, confirm, onInvalidated = () => {}, onError = () => {} }) {
    this.getCandidate = getCandidate; this.confirm = confirm;
    this.onInvalidated = onInvalidated; this.onError = onError; this._pending = null;
  }

  intercept(proceed, { onCancel = () => {} } = {}) {
    if (this._pending) return true;
    const candidate = this.getCandidate();
    if (!hasPreviewChanges(candidate)) return false;
    const ticket = { candidate, text: candidate.text, promise: null };
    this._pending = ticket;
    let decision;
    try { decision = this.confirm(); }
    catch { this._pending = null; this.onError(); return true; }
    ticket.promise = Promise.resolve(decision).then(approved => {
      if (!approved) { onCancel(); return; }
      if (this.getCandidate() !== ticket.candidate || ticket.candidate.text !== ticket.text) { this.onInvalidated(); return; }
      proceed(ticket.candidate);
    }).catch(() => this.onError()).finally(() => { if (this._pending === ticket) this._pending = null; });
    return true;
  }

  whenSettled() { return this._pending?.promise ?? Promise.resolve(); }
}
