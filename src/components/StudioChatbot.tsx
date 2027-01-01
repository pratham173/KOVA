import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { formatCurrency } from '../lib/commerce';
import { ProductImage } from './ProductImage';

interface RecommendedCard {
  id: number;
  name: string;
  slug: string;
  priceMinor: number;
  currency: string;
  categoryName: string | null;
  image: string;
  stock: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: RecommendedCard[];
}

interface ChatApiResponse {
  reply: string;
  products: RecommendedCard[];
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const STARTER_PROMPTS = [
  'Best KOVA picks for a clean desk setup',
  'Tips for choosing warm lighting & avoiding glare',
  'How do ordering, payment, and tracking work?',
  'Tabletop decor ideas for a minimalist room',
];

function renderBoldText(line: string, keyPrefix: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[#171716] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = (idx: number) => {
    if (listItems.length === 0 || !listType) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`list-${idx}`} className="list-decimal pl-4 space-y-1 my-1.5">
          {listItems.map((item, liIdx) => (
            <li key={`li-${idx}-${liIdx}`} className="leading-relaxed">
              {renderBoldText(item, `li-${idx}-${liIdx}`)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`list-${idx}`} className="list-disc pl-4 space-y-1 my-1.5">
          {listItems.map((item, liIdx) => (
            <li key={`li-${idx}-${liIdx}`} className="leading-relaxed">
              {renderBoldText(item, `li-${idx}-${liIdx}`)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(idx);
      return;
    }
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (listType && listType !== 'ul') flushList(idx);
      listType = 'ul';
      listItems.push(bulletMatch[1]);
      return;
    }
    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (listType && listType !== 'ol') flushList(idx);
      listType = 'ol';
      listItems.push(orderedMatch[1]);
      return;
    }
    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderBoldText(trimmed, `p-${idx}`)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className="space-y-1.5 text-[13px]">{blocks}</div>;
}

export function StudioChatbot() {
  const { navigate } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 140);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const historyPayload = messages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const data = await apiFetch<ChatApiResponse>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: historyPayload,
        }),
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        products: Array.isArray(data.products) ? data.products : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach the Studio Guide right now.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
    setInput('');
    inputRef.current?.focus();
  };

  const handleProductClick = (slug: string) => {
    setOpen(false);
    navigate(`/product/${slug}`);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="KOVA Studio Guide chat"
            data-testid="studio-chatbot-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="pointer-events-auto bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border border-[#171716]/12 dark:border-white/12 shadow-2xl w-[calc(100vw-2rem)] sm:w-[392px] h-[min(560px,calc(100dvh-8.5rem))] rounded-sm flex flex-col overflow-hidden text-[#171716] dark:text-[#F3F1EC]"
          >
            {/* Header */}
            <header className="h-14 px-4 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between gap-3 shrink-0 bg-[#F7F5F0] dark:bg-[#17171A]">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold tracking-[-0.02em] leading-none">
                  KOVA Guide
                </h2>
                <p className="text-[11px] text-[#5C5851] dark:text-[#A4A097] mt-1 truncate">
                  Products, desk setups, decor tips & site help
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Clear conversation"
                    title="Clear conversation"
                    data-testid="chatbot-reset"
                    className="h-8 w-8 rounded-[3px] border border-transparent hover:border-[#171716]/12 dark:hover:border-white/12 hover:bg-[#171716]/6 dark:hover:bg-white/10 inline-flex items-center justify-center text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close KOVA Guide"
                  data-testid="chatbot-close"
                  className="h-8 w-8 rounded-[3px] border border-transparent hover:border-[#171716]/12 dark:hover:border-white/12 hover:bg-[#171716]/6 dark:hover:bg-white/10 inline-flex items-center justify-center text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F7F5F0]/95 dark:bg-[#17171A]/95">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-[3px] bg-[#EFECE5] dark:bg-white/[0.05] border border-[#171716]/8 dark:border-white/8 text-[13px] leading-relaxed text-[#3D3A35] dark:text-[#D9D5CE]">
                    Ask anything about KOVA Studio—what products to watch for, how to plan a calm
                    desk setup, lighting and tabletop decor tips, or how orders and the site work.
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-[#6B675E] dark:text-[#9A968E]">
                      Suggested questions
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="text-left px-3 py-2.5 rounded-[3px] border border-[#171716]/12 dark:border-white/12 bg-white/70 dark:bg-white/[0.03] hover:bg-[#171716] hover:text-[#F7F5F0] hover:border-[#171716] dark:hover:bg-[#F3F1EC] dark:hover:text-[#141413] text-xs font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span>{prompt}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={
                        msg.role === 'user'
                          ? 'max-w-[85%] px-3.5 py-2.5 rounded-[3px] bg-[#171716] dark:bg-[#F3F1EC] text-[#F7F5F0] dark:text-[#141413] text-[13px] leading-relaxed whitespace-pre-wrap'
                          : 'w-full px-3.5 py-3 rounded-[3px] bg-white/80 dark:bg-white/[0.05] border border-[#171716]/10 dark:border-white/10 text-[#2E2C28] dark:text-[#E8E4DC]'
                      }
                    >
                      {msg.role === 'user' ? (
                        msg.content
                      ) : (
                        <FormattedMessage content={msg.content} />
                      )}
                    </div>

                    {msg.role === 'assistant' && msg.products && msg.products.length > 0 && (
                      <div className="mt-2 w-full grid grid-cols-1 gap-1.5">
                        {msg.products.map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => handleProductClick(prod.slug)}
                            className="w-full p-2 rounded-[3px] border border-[#171716]/10 dark:border-white/10 bg-[#F7F5F0] dark:bg-[#1E1E22] hover:border-[#3B66F5] dark:hover:border-[#6389FF] flex items-center gap-3 text-left transition-colors cursor-pointer group"
                          >
                            <div className="w-11 h-11 rounded-[2px] overflow-hidden shrink-0 bg-[#E6E1D8] dark:bg-[#141417]">
                              <ProductImage
                                src={prod.image}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#171716] dark:text-[#F3F1EC] truncate group-hover:text-[#3B66F5] dark:group-hover:text-[#7BA1FF] transition-colors">
                                {prod.name}
                              </p>
                              <p className="text-[11px] text-[#5C5851] dark:text-[#A4A097] mt-0.5 font-mono tabular-nums">
                                {formatCurrency(prod.priceMinor)}
                                {prod.stock > 0 ? '' : ' · Out of stock'}
                              </p>
                            </div>
                            <ArrowUpRight
                              className="w-3.5 h-3.5 shrink-0 text-[#6B675E] dark:text-[#9A968E] group-hover:text-[#3B66F5]"
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-start">
                  <div
                    role="status"
                    className="px-3.5 py-2.5 rounded-[3px] bg-white/80 dark:bg-white/[0.05] border border-[#171716]/10 dark:border-white/10 text-xs text-[#5C5851] dark:text-[#A4A097]"
                  >
                    Thinking…
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="px-3 py-2.5 rounded-[3px] bg-[#FEE2E2] dark:bg-[#7F1D1D]/35 border border-[#EF4444]/30 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-[#171716]/10 dark:border-white/10 bg-[#F7F5F0] dark:bg-[#17171A] shrink-0"
            >
              <div className="flex items-end gap-2">
                <label htmlFor="studio-chat-input" className="sr-only">
                  Ask KOVA Guide
                </label>
                <textarea
                  id="studio-chat-input"
                  ref={inputRef}
                  rows={1}
                  maxLength={1200}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about products, desk setups, decor…"
                  className="flex-1 min-h-[38px] max-h-24 px-3 py-2 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-[13px] text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] resize-none focus:outline-none focus-visible:outline-none focus:border-[#3B66F5] dark:focus:border-[#6389FF] transition-colors"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  data-testid="chatbot-send"
                  aria-label="Send message"
                  className="h-[38px] w-[38px] rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white inline-flex items-center justify-center transition-colors disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Launcher Button */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen((prev) => !prev)}
        data-testid="studio-chatbot-toggle"
        aria-expanded={open}
        aria-label={open ? 'Close KOVA Guide chat' : 'Open KOVA Guide chat'}
        className="pointer-events-auto h-11 px-3.5 sm:px-4 rounded-[3px] bg-[#171716] dark:bg-[#F3F1EC] text-[#F7F5F0] dark:text-[#141413] hover:bg-[#3B66F5] dark:hover:bg-[#6389FF] dark:hover:text-white border border-white/10 dark:border-black/10 shadow-lg inline-flex items-center gap-2 text-xs font-semibold tracking-tight transition-colors cursor-pointer whitespace-nowrap"
      >
        {open ? (
          <X className="w-4 h-4" aria-hidden="true" />
        ) : (
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{open ? 'Close Guide' : 'Studio Guide'}</span>
      </motion.button>
    </div>
  );
}
