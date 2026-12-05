import { useCallback, useEffect, useRef, useState } from 'react';
import { sendChatMessage } from '../../lib/chat.js';

const STORAGE_KEY = 'circuit-chat';

function load() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

/**
 * Conversation state for the chat widget. Kept in sessionStorage so it survives page
 * navigation and reloads within the tab, but not across browser sessions.
 */
export function useChat() {
  const [messages, setMessages] = useState(load);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      /* storage full or disabled: the chat still works in memory */
    }
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  /** Ask for a reply to `history` (whose last item is the user's message). */
  const request = useCallback(async (history) => {
    setMessages(history);
    setPending(true);
    setError(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const reply = await sendChatMessage(history, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      setMessages([
        ...history,
        { id: newId(), role: 'assistant', content: reply.content, products: reply.products || [] },
      ]);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Không gửi được tin nhắn');
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setPending(false);
      }
    }
  }, []);

  const send = useCallback(
    (text) => {
      const content = text.trim();
      if (!content || pending) return;
      request([...messages, { id: newId(), role: 'user', content }]);
    },
    [messages, pending, request],
  );

  /** Re-send after an error: the last message is still the unanswered user message. */
  const retry = useCallback(() => {
    if (pending || messages[messages.length - 1]?.role !== 'user') return;
    request(messages);
  }, [messages, pending, request]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPending(false);
    setMessages([]);
    setError(null);
  }, []);

  return { messages, pending, error, send, retry, reset };
}
