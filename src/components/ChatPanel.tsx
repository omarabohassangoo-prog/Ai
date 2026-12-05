import { useEffect, useRef, useState } from 'react';
import { Send, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type {
  GenerationMode,
  MemoryMessage,
  ModelSnapshot,
  ReplyStrategy,
} from '../types/model';

interface ChatPanelProps {
  snapshot: ModelSnapshot;
  persona: string;
  onPersonaChange: (value: string) => void;
  generationMode: GenerationMode;
  onGenerationModeChange: (mode: GenerationMode) => void;
  messages: MemoryMessage[];
  activeThinking: string[] | null;
  isThinking: boolean;
  onSend: (query: string) => void;
  onClearChat: () => void;
  lang: AppLanguage;
}

export function ChatPanel({
  snapshot,
  persona,
  onPersonaChange,
  generationMode,
  onGenerationModeChange,
  messages,
  activeThinking,
  isThinking,
  onSend,
  onClearChat,
  lang,
}: ChatPanelProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';
  const [input, setInput] = useState(lang === 'ar' ? 'كيف حالك' : 'Hello');
  const [showPersona, setShowPersona] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activeThinking, isThinking]);

  function strategyLabel(strategy?: ReplyStrategy): string | null {
    switch (strategy) {
      case 'neural_generative':
        return t.chatStrategyNeural;
      case 'neural_evolved':
        return t.chatStrategyEvolved;
      case 'self_awareness':
        return t.chatStrategySelfAware;
      case 'trained_match':
        return t.chatStrategyMatch;
      default:
        return null;
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    setInput('');
    onSend(trimmed);
  };

  return (
    <section
      id="chat-panel"
      aria-label={t.chatTitle}
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-100">
            {t.chatTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {snapshot.contextLength} tokens · {snapshot.layersCount}×{snapshot.dim} ({snapshot.numHeads} heads) · {snapshot.perWordSlots.toLocaleString('en-US')} slots —{' '}
            <span className="text-emerald-300">
              {snapshot.replyCapacityTier} ({snapshot.replyIntelligencePercent}%)
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label={t.chatStrategy}
            value={generationMode}
            onChange={(e) =>
              onGenerationModeChange(e.target.value as GenerationMode)
            }
            className="rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500/60 focus:outline-none cursor-pointer"
          >
            <option value="adaptive">{t.chatModeAdaptive}</option>
            <option value="generative">{t.chatModeSample}</option>
            <option value="weight_only">{t.chatModeGreedy}</option>
          </select>
          <button
            type="button"
            onClick={onClearChat}
            disabled={messages.length === 0 && !isThinking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.chatClear}</span>
          </button>
        </div>
      </div>

      {/* Persona configuration */}
      <div className="border-b border-slate-800/80 px-5 py-3 bg-[#0E1626]">
        <button
          type="button"
          onClick={() => setShowPersona((prev) => !prev)}
          className="flex w-full items-center justify-between text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
        >
          <span>{t.chatPersonaLabel}</span>
          {showPersona ? (
            <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
        </button>
        {showPersona && (
          <textarea
            value={persona}
            onChange={(e) => onPersonaChange(e.target.value)}
            rows={2}
            placeholder={t.chatPersonaPlaceholder}
            aria-label={t.chatPersonaLabel}
            className="mt-2.5 w-full resize-none rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
        )}
      </div>

      {/* Conversation feed */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto px-5 py-4 space-y-3"
      >
        {messages.length === 0 && !isThinking ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-medium text-slate-300">
              {t.chatEmptyNotice}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const sLabel = strategyLabel(msg.replyStrategy);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? (isRtl ? 'items-start' : 'items-end') : 'items-stretch'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] rounded-lg bg-slate-800/90 border border-slate-700/80 px-4 py-2.5 text-sm leading-relaxed text-slate-100">
                    <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{isRtl ? 'المستخدم' : 'User'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    </div>
                    <p>{msg.text}</p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-800 bg-[#0A101D] px-4 py-3 text-sm leading-relaxed text-slate-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-emerald-400">{t.appName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        {sLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-400">{sLabel}</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500 tabular-nums">
                        {msg.confidence !== undefined && (
                          <span>{t.chatConfidence}: {Math.round(msg.confidence * 100)}%</span>
                        )}
                        {msg.matchedExample && (
                          <span>Weight: {msg.matchedExample.weight}</span>
                        )}
                      </div>
                    </div>

                    {msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                      <div className="rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-200/90">
                        <div className="font-medium text-amber-300 mb-1">
                          {t.chatThinkingLabel}
                        </div>
                        <ul className="space-y-0.5 text-amber-100/80">
                          {msg.thinkingSteps.map((step, idx) => (
                            <li key={idx}>• {step}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="text-slate-100">{msg.text}</p>
                  </div>
                )}
              </div>
            );
          })
        )}

        {isThinking && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
            {activeThinking && activeThinking.length > 0 ? (
              <div>
                <div className="font-semibold text-amber-300 mb-1">
                  {t.chatThinkingLabel}
                </div>
                <ul className="space-y-0.5">
                  {activeThinking.map((step, i) => (
                    <li key={i}>• {step}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <span>{t.chatThinking}</span>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800 px-5 py-4 bg-[#0E1626] rounded-b-xl"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.chatInputPlaceholder}
            aria-label={t.chatTitle}
            className="flex-1 rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isThinking || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className={`h-4 w-4 ${isRtl ? '' : 'rotate-180'}`} aria-hidden="true" />
            <span>{isThinking ? t.chatThinking : t.chatSend}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
