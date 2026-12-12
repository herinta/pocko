import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Mic, MoreHorizontal, Sparkles, X } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { usePockoStore } from '../../store/usePockoStore';
import { formatIDRCompact } from '../../utils/currency';
import { PockoLogo } from '../shared/PockoLogo';

const QUICK_PROMPTS = [
  'Show me the plan',
  'What if I skip coffee?',
  'Berapa pengeluaran hari ini?',
];

export const AiAssistantPanel: React.FC = () => {
  const aiOpen = usePockoStore((s) => s.aiOpen);
  const setAiOpen = usePockoStore((s) => s.setAiOpen);
  const chatMessages = usePockoStore((s) => s.chatMessages);
  const sendAiMessage = usePockoStore((s) => s.sendAiMessage);
  const darkMode = usePockoStore((s) => s.darkMode);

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
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-xs"
          />

          {/* Modal on Mobile / Right Slide-over Drawer on Desktop */}
          <motion.aside
            aria-label="Pocko AI Financial Simulator"
            initial={{ x: '100%', opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.5 }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-[#F7F6F2] shadow-2xl md:w-[420px] md:border-l md:border-zinc-900/8 dark:bg-[#0E1B24] dark:md:border-white/10"
          >
            {/* Header */}
            <header className="flex items-center justify-between border-b border-zinc-900/6 bg-white/80 px-4 py-3.5 backdrop-blur-md dark:border-white/8 dark:bg-[#13222D]/90">
              <button
                type="button"
                aria-label="Close AI assistant"
                onClick={() => setAiOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1.5">
                <PockoLogo className="text-lg" />
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                  <Sparkles className="h-2.5 w-2.5" />
                  AI
                </span>
              </div>

              <button
                type="button"
                aria-label="Simulator info"
                onClick={() => sendAiMessage('Lihat progres target tabungan')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </header>

            {/* Chat Messages */}
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
              {chatMessages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl rounded-br-md bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="pocko-card w-full max-w-[92%] rounded-[24px] rounded-tl-md p-4">
                      <p className="text-[13px] font-medium leading-relaxed text-zinc-800 dark:text-zinc-100">
                        {msg.text}
                      </p>

                      {msg.projection && (
                        <div className="mt-3 rounded-2xl border border-zinc-900/6 bg-[#F8FAFC] p-3 dark:border-white/8 dark:bg-[#192A37]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                              {msg.projection.title}
                            </span>
                            <span className="tabular-nums rounded-full bg-[#E2F5EA] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300">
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
                                      <div className="rounded-lg bg-zinc-900 px-2 py-1 text-[10px] font-bold text-white">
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
                                          ? '#2563EB'
                                          : darkMode
                                            ? '#3B82F6'
                                            : '#93C5FD'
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
                        <p className="mt-3 text-[13px] font-medium leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {msg.followUpText}
                        </p>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Quick Prompt Chips & Input */}
            <div className="border-t border-zinc-900/6 bg-white/85 px-4 pt-3 pb-5 backdrop-blur-md dark:border-white/8 dark:bg-[#13222D]/95">
              <div className="mb-3 flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendAiMessage(prompt)}
                    className="cursor-pointer rounded-full border border-blue-600/15 bg-blue-50/80 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 active:scale-95 dark:border-blue-400/20 dark:bg-blue-500/15 dark:text-blue-300"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-full border border-zinc-900/10 bg-[#F7F6F2] p-1.5 pl-4 dark:border-white/10 dark:bg-[#0B151D]"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about your money..."
                  className="flex-1 bg-transparent text-sm text-zinc-900 placeholder-zinc-400 outline-none dark:text-white"
                />
                <button
                  type="button"
                  aria-label="Voice prompt suggestion"
                  onClick={() => sendAiMessage('What if I skip coffee?')}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  aria-label="Send message"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-sm transition hover:brightness-105 active:scale-95"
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
