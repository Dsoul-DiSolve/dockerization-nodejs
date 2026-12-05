/**
 * Chat assistant transport — the ONLY place that knows where replies come from.
 *
 * The UI (components/chat/*) talks to `sendChatMessage` and never to the network directly, so
 * plugging in a real AI later means changing just this file:
 *
 *   export async function sendChatMessage(messages, { signal } = {}) {
 *     return api.post('/chat', { messages: toWire(messages) }, { signal });
 *   }
 *
 * Message shape used across the UI (mirrors LLM chat APIs, so it can be sent as-is):
 *   { id: string, role: 'user' | 'assistant', content: string, products?: ChatProduct[] }
 * A ChatProduct is the same summary the catalog returns:
 *   { id, slug, name, brand, image, minPrice, maxPrice, inStock }
 *
 * The reply must resolve to `{ content: string, products?: ChatProduct[] }`.
 */

/** Flip to false to hide the launcher everywhere (e.g. when the backend reports no API key). */
export const CHAT_ENABLED = true;

export const CHAT_GREETING =
  'Xin chào! Mình là trợ lý Circuit. Bạn đang tìm laptop, linh kiện hay màn hình? Hãy cho mình biết nhu cầu và ngân sách nhé.';

/** Quick prompts shown on an empty conversation. */
export const CHAT_SUGGESTIONS = [
  'Laptop gaming dưới 30 triệu',
  'Màn hình cho dân thiết kế',
  'Build PC văn phòng giá rẻ',
];

/** Strip UI-only fields before sending history to a backend. */
export function toWire(messages) {
  return messages.map(({ role, content }) => ({ role, content }));
}

/**
 * Placeholder reply until the AI backend exists. Keeps the same async contract
 * (latency, AbortSignal) so the UI's loading/cancel paths are exercised already.
 */
export async function sendChatMessage(_messages, { signal } = {}) {
  await new Promise((resolve, reject) => {
    const t = setTimeout(resolve, 600);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
  return {
    content:
      'Tính năng tư vấn tự động đang được phát triển. Trong lúc chờ, bạn có thể dùng ô tìm kiếm hoặc bộ lọc ở trang Sản phẩm nhé!',
    products: [],
  };
}
