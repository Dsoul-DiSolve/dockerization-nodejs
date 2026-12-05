import env from '../../config/env.js';
import AppError from '../../lib/AppError.js';

// HTTP client for ai-service. Any failure (service down, timeout) becomes a 503 so the
// frontend can show a friendly "assistant unavailable" message; the rest of the shop is unaffected.
const unavailable = () =>
  new AppError(503, 'AI_UNAVAILABLE', 'Trợ lý AI đang tạm thời không khả dụng, vui lòng thử lại sau');

async function call(path, { body, contentType = 'application/json', timeoutMs = 30_000 } = {}) {
  let res;
  try {
    res = await fetch(`${env.aiServiceUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': contentType },
      body: body === undefined ? undefined : contentType === 'application/json' ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw unavailable();
  }
  if (!res.ok) {
    if (res.status === 400 || res.status === 413) {
      const err = await res.json().catch(() => null);
      throw AppError.badRequest(err?.error?.message || 'Dữ liệu không hợp lệ', undefined, 'AI_BAD_REQUEST');
    }
    throw unavailable();
  }
  return res.json();
}

export const aiStatus = () => call('/health', { timeoutMs: 2000 });
export const chatIntent = (messages) => call('/chat/intent', { body: { messages } });
export const chatReply = (payload) => call('/chat/reply', { body: payload });
export const classifyImage = (buffer, mimeType) =>
  call('/vision/classify', { body: buffer, contentType: mimeType });
