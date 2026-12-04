/** Generic adapter boundary retained for tests/embedders. Native API UI uses api-review.js. */
import { sanitizePreferences } from './review.js';
import { apiSnapshot } from './api-review.js';

export function getProviderStatus(provider = null) {
  return provider && typeof provider.review === 'function' && provider.id && provider.name
    ? { configured: true, id: provider.id, name: provider.name }
    : { configured: false, id: null, name: 'No service configured', reason: 'No AI service is connected. Local review works without an account or API key.' };
}

/** The caller must display service + exact payload before obtaining a send action. */
export function buildRemotePreview(input = {}, provider = null) {
  const service = getProviderStatus(provider);
  const payload = {
    ...apiSnapshot(input, input.findings ?? [], input.guidanceLevel),
    prompt: String(input.prompt || ''),
    task: String(input.taskId || input.taskOverride || 'general'),
    additionalContext: Array.isArray(input.context) ? input.context.map(String) : typeof input.context === 'string' ? input.context : '',
    preferences: sanitizePreferences(input.preferences),
  };
  return {
    service, payload, exactRequest: JSON.stringify(payload, null, 2),
    notice: 'Only this displayed payload would be sent after a separate Send action. No history, credentials or draft from another page is included.',
  };
}

/** Future service adapters implement review(payload,{signal}); ranking remains local. */
export async function requestRemoteReview(preview, { provider = null, confirmed = false, signal } = {}) {
  if (!confirmed) return { status: 'cancelled', sent: false, message: 'No remote request was authorized.' };
  const service = getProviderStatus(provider);
  if (!service.configured) return { status: 'unavailable', sent: false, message: service.reason };
  if (!preview || preview.service.id !== service.id || preview.service.name !== service.name || preview.exactRequest !== JSON.stringify(preview.payload, null, 2)) throw new Error('The request or service changed after preview. Preview it again before sending.');
  if (signal?.aborted) return { status: 'cancelled', sent: false, message: 'Stopped before sending.' };
  try {
    const value = await provider.review(JSON.parse(preview.exactRequest), { signal });
    if (signal?.aborted) return { status: 'stopped', sent: true, message: 'Stopped displaying assistance. This does not recall a request already sent.' };
    return { status: 'suggestion', sent: true, service: service.name, value, notice: 'Optional AI suggestion; not recommendation evidence.' };
  } catch (error) {
    return { status: signal?.aborted ? 'stopped' : 'failed', sent: true, message: signal?.aborted ? 'Stopped. A sent request cannot be recalled.' : 'The optional AI service could not complete this request. Your draft is unchanged.', notice: 'The local review and original draft remain available. A sent request cannot be recalled by local reset.' };
  }
}
