import { api } from './api.js';

/**
 * Chat assistant transport — the ONLY place that knows where replies come from.
 *
 * The UI (components/chat/*) talks to `sendChatMessage` and never to the network directly.
 * Backend: POST /api/v1/ai/chat { messages } -> { content, products, engine }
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
 * Ask the shop assistant (api -> ai-service). The api searches the real catalogue, so the
 * returned products are always items the shop sells, with current prices and stock.
 */
export async function sendChatMessage(messages, { signal } = {}) {
  const res = await api.post('/ai/chat', { messages: toWire(messages).slice(-12) }, { signal });
  return { content: res.content, products: res.products || [] };
}
