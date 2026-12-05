import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Send, X } from 'lucide-react';
import { api } from '../api';
import { useI18n } from '../context/LanguageContext';
import { formatMoney } from '../format';
import type { ChatTurn } from '../types';

const STARTER_PROMPTS_VI = [
  'Tư vấn laptop pin tốt đang còn hàng',
  'Phân loại A, B, C khác nhau thế nào',
  'Chính sách phí giao hàng và thanh toán',
];

const STARTER_PROMPTS_EN = [
  'Recommend an in-stock laptop with strong battery',
  'How do condition grades A, B, C work',
  'Shipping fees and payment policy',
];

export function ChatWidget() {
  const location = useLocation();
  const { lang, tx } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, sending, open]);

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const historyPayload = turns.slice(-8).map((t) => ({
      role: t.role,
      content: t.content,
    }));

    setTurns((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setSending(true);

    try {
      const res = await api.sendChat({
        message: trimmed,
        history: historyPayload,
        lang,
      });
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          suggestedProducts: res.suggested_products,
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: tx(
            'Hiện chưa kết nối được trợ lý tư vấn, bạn vui lòng thử lại sau ít giây.',
            'Unable to reach the shopping assistant right now, please try again shortly.'
          ),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const starterPrompts = lang === 'en' ? STARTER_PROMPTS_EN : STARTER_PROMPTS_VI;

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <div className="chat-widget-root">
      {open && (
        <aside
          className="chat-panel"
          aria-label={tx('Trợ lý tư vấn Take Ownership', 'Take Ownership shopping assistant')}
          data-testid="chat-widget-panel"
        >
          <div className="chat-panel-header">
            <div className="chat-panel-title-wrap">
              <span className="chat-launcher-dot" aria-hidden="true" />
              <div>
                <div className="chat-panel-title">
                  {tx('Trợ lý Take Ownership', 'Take Ownership Assistant')}
                </div>
                <div className="chat-panel-subtitle">
                  {tx('Tư vấn thiết bị, pin và giao hàng', 'Device, battery and shipping advice')}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="chat-close-btn"
              aria-label={tx('Đóng khung chat', 'Close chat')}
              onClick={() => setOpen(false)}
              data-testid="chat-widget-close"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="chat-messages" ref={listRef} aria-live="polite">
            <div className="chat-bubble assistant">
              {tx(
                'Xin chào, mình có thể giúp bạn chọn laptop, điện thoại, máy tính bảng theo ngân sách, kiểm tra pin hoặc giải đáp phí giao hàng.',
                'Hello, I can help you pick a laptop, phone, or tablet by budget, check battery health, or explain shipping and grading.'
              )}
              {turns.length === 0 && (
                <div className="chat-suggestions-strip" style={{ marginTop: 10 }}>
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="chat-prompt-chip"
                      onClick={() => void sendQuestion(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {turns.map((turn, idx) => (
              <div key={idx} className={`chat-bubble ${turn.role}`}>
                <div>{turn.content}</div>
                {turn.role === 'assistant' &&
                  turn.suggestedProducts &&
                  turn.suggestedProducts.length > 0 && (
                    <div className="chat-product-cards">
                      {turn.suggestedProducts.map((prod) => (
                        <Link
                          key={prod.id}
                          to={`/products/${prod.id}`}
                          className="chat-product-card"
                          onClick={() => setOpen(false)}
                          data-testid={`chat-product-link-${prod.id}`}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {prod.name}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                              {prod.grade === 'Parts'
                                ? 'Parts'
                                : lang === 'en'
                                  ? `Grade ${prod.grade}`
                                  : `Loại ${prod.grade}`}
                              {prod.battery !== null ? ` · ${prod.battery}%` : ''}
                            </div>
                          </div>
                          <span className="mono" style={{ fontWeight: 700, flexShrink: 0 }}>
                            {formatMoney(prod.price)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {sending && (
              <div className="chat-bubble assistant" style={{ color: 'var(--ink-muted)' }}>
                {tx('Đang kiểm tra kho thiết bị…', 'Checking live inventory…')}
              </div>
            )}
          </div>

          <form className="chat-input-bar" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tx('Nhập câu hỏi về sản phẩm…', 'Ask about devices or shipping…')}
              maxLength={500}
              aria-label={tx('Câu hỏi cho trợ lý', 'Question for assistant')}
              data-testid="chat-widget-input"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!input.trim() || sending}
              aria-label={tx('Gửi câu hỏi', 'Send question')}
              data-testid="chat-widget-send"
            >
              <Send size={16} aria-hidden="true" />
            </button>
          </form>
        </aside>
      )}

      <button
        type="button"
        className="chat-launcher-btn"
        aria-expanded={open}
        aria-label={
          open
            ? tx('Thu gọn trợ lý tư vấn', 'Minimize shopping assistant')
            : tx('Mở trợ lý tư vấn AI', 'Open AI shopping assistant')
        }
        onClick={() => setOpen((prev) => !prev)}
        data-testid="chat-widget-toggle"
      >
        <span className="chat-launcher-dot" aria-hidden="true" />
        <MessageCircle size={18} aria-hidden="true" />
        <span className="chat-launcher-label">{tx('Tư vấn AI', 'AI Chat')}</span>
      </button>
    </div>
  );
}
