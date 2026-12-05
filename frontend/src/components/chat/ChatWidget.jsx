import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, RotateCcw, SendHorizontal, X } from 'lucide-react';
import { CHAT_ENABLED, CHAT_GREETING, CHAT_SUGGESTIONS } from '../../lib/chat.js';
import { useChat } from './useChat.js';
import ChatMessage from './ChatMessage.jsx';

const MAX_LEN = 500;

/**
 * Floating assistant: launcher button in the bottom-right corner plus a chat panel.
 * Purely presentational — replies come from lib/chat.js via useChat, so swapping in a real
 * AI backend does not touch this component.
 */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const { messages, pending, error, send, retry, reset } = useChat();
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, error, open]);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!CHAT_ENABLED) return null;

  const submit = (e) => {
    e?.preventDefault();
    if (!draft.trim() || pending) return;
    send(draft);
    setDraft('');
  };

  return (
    <div className={`chat ${open ? 'chat--open' : ''}`}>
      {open && (
        <section className="chat-panel" role="dialog" aria-label="Trợ lý mua sắm Circuit">
          <header className="chat-panel__head">
            <span className="chat-panel__avatar" aria-hidden="true">
              <Bot size={18} />
            </span>
            <div className="chat-panel__title">
              <strong>Trợ lý Circuit</strong>
              <span>Tư vấn chọn máy và linh kiện</span>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                className="chat-icon-btn"
                onClick={reset}
                aria-label="Cuộc trò chuyện mới"
                title="Cuộc trò chuyện mới"
              >
                <RotateCcw size={16} />
              </button>
            )}
            <button type="button" className="chat-icon-btn" onClick={() => setOpen(false)} aria-label="Đóng">
              <X size={18} />
            </button>
          </header>

          <div className="chat-panel__list" ref={listRef} aria-live="polite">
            <ChatMessage message={{ id: 'greeting', role: 'assistant', content: CHAT_GREETING }} />
            {messages.map((m) => (
              <ChatMessage key={m.id} message={m} onNavigate={() => setOpen(false)} />
            ))}
            {messages.length === 0 && (
              <div className="chat-suggest">
                {CHAT_SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="chat-suggest__chip" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {pending && (
              <div className="chat-msg chat-msg--assistant">
                <div className="chat-msg__bubble chat-typing" aria-label="Đang trả lời">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
            {error && (
              <div className="chat-error" role="alert">
                <span>{error}</span>
                <button type="button" onClick={retry}>
                  Thử lại
                </button>
              </div>
            )}
          </div>

          <form className="chat-panel__form" onSubmit={submit}>
            <textarea
              ref={inputRef}
              className="chat-panel__input"
              rows={1}
              value={draft}
              maxLength={MAX_LEN}
              placeholder="Nhập câu hỏi của bạn..."
              aria-label="Tin nhắn"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
              }}
            />
            <button type="submit" className="chat-send" disabled={!draft.trim() || pending} aria-label="Gửi">
              <SendHorizontal size={18} />
            </button>
          </form>
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        className="chat-launcher"
        aria-label={open ? 'Đóng trợ lý' : 'Mở trợ lý mua sắm'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X size={24} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}
