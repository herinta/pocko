import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Mic, MoreHorizontal, Sparkles, X } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { usePockoStore } from '../../store/usePockoStore';
import { formatIDRCompact } from '../../utils/currency';
import { ScenicBackdrop } from '../shared/ScenicBackdrop';
import { PockoLogo } from '../shared/PockoLogo';

const QUICK_PROMPTS = [
  'Show my savings balance',
  'What if I skip coffee?',
  'How much did I spend today?',
];

export const AiAssistantPanel: React.FC = () => {
  const darkMode = usePockoStore((s) => s.darkMode);
  const aiOpen = usePockoStore((s) => s.aiOpen);
  const setAiOpen = usePockoStore((s) => s.setAiOpen);
  const chatMessages = usePockoStore((s) => s.chatMessages);
  const sendAiMessage = usePockoStore((s) => s.sendAiMessage);

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (aiOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages, aiOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendAiMessage(input);
    setInput('');
  };

  return (
    <AnimatePresence>
      {aiOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAiOpen(false)}
            className="fixed inset-0 z-40 scrim backdrop-blur-xs"
          />

          {/* Modal on Mobile / Right Slide-over Drawer on Desktop */}
          <motion.aside
            aria-label="Pocko AI Financial Simulator"
            initial={{ x: '100%', opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.5 }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full flex-col shadow-2xl md:w-[420px]"
          >
            <ScenicBackdrop embedded darkMode={darkMode} />
            {/* Header */}
            <header className="glass flex items-center justify-between px-4 py-3.5">
              <button
                type="button"
                aria-label="Close AI assistant"
                onClick={() => setAiOpen(false)}
                className="icon-btn"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1.5">
                <PockoLogo className="text-lg" />
                <span className="tint inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold">
                  <Sparkles className="h-2.5 w-2.5" />
                  AI
                </span>
              </div>

              <button
                type="button"
                aria-label="Simulator info"
                onClick={() => sendAiMessage('Show my savings balance')}
                className="icon-btn"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </header>

            {/* Chat Messages */}
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
              {chatMessages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="solid-accent max-w-[82%] rounded-2xl rounded-br-md px-4 py-2.5 text-[13px] font-semibold">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="pocko-card w-full max-w-[92%] p-4">
                      <p className="text-[13px] font-medium leading-relaxed text-zinc-800 dark:text-zinc-100">
                        {msg.text}
                      </p>

                      {msg.projection && (
                        <div className="inset-panel mt-3 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-muted">
                              {msg.projection.title}
                            </span>
                            <span className="tint tabular-nums rounded-full px-2 py-0.5 text-[10px] font-extrabold">
                              {msg.projection.badge}
                            </span>
                          </div>

                          <div className="mt-2 h-24 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={msg.projection.bars} barCategoryGap="22%">
                                <Tooltip
                                  cursor={{ fill: 'transparent' }}
                                  content={({ active, payload }) => {
                                    if (!active || !payload?.length) return null;
                                    const pt = payload[0].payload as {
                                      week: string;
                                      projected: number;
                                    };
                                    return (
                                      <div className="glass glass-overlay rounded-lg px-3 py-1.5 text-xs">
                                        {pt.week}: {formatIDRCompact(pt.projected)}
                                      </div>
                                    );
                                  }}
                                />
                                <Bar dataKey="projected" radius={[5, 5, 3, 3]}>
                                  {msg.projection.bars.map((_, idx) => (
                                    <Cell
                                      key={idx}
                                      fill={
                                        idx >= msg.projection!.bars.length - 2
                                          ? 'var(--pine)'
                                          : 'var(--chart-secondary)'
                                      }
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {msg.followUpText && (
                        <p className="mt-3 text-[13px] font-medium leading-relaxed text-muted">
                          {msg.followUpText}
                        </p>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Quick Prompt Chips & Input */}
            <div className="glass px-4 pt-3 pb-5">
              <div className="mb-3 flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendAiMessage(prompt)}
                    className="btn-secondary btn-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSubmit}
                className="field flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about your money..."
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
                <button
                  type="button"
                  aria-label="Voice prompt suggestion"
                  onClick={() => sendAiMessage('What if I skip coffee?')}
                  className="icon-btn"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  aria-label="Send message"
                  className="btn btn-round"
                >
                  <ArrowUp className="h-4 w-4 stroke-[2.5]" />
                </button>
              </form>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
