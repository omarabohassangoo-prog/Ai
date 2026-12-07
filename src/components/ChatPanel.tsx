import { useEffect, useRef, useState } from 'react';
import { Atom, Send, Trash2, ChevronDown, ChevronUp, Sliders, Sparkles, ThumbsUp, ThumbsDown, Scale, Zap } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type {
  DecodingMethod,
  DecodingOptions,
  GenerationMode,
  MemoryMessage,
  ModelSnapshot,
  ReplyStrategy,
} from '../types/model';

const ALL_DECODING_METHODS: DecodingMethod[] = [
  'top_p',
  'greedy',
  'beam_search',
  'random_sampling',
  'top_k',
  'contrastive_search',
];

interface ChatPanelProps {
  snapshot: ModelSnapshot;
  persona: string;
  onPersonaChange: (value: string) => void;
  generationMode: GenerationMode;
  onGenerationModeChange: (mode: GenerationMode) => void;
  decodingOptions: DecodingOptions;
  onDecodingOptionsChange: (options: DecodingOptions) => void;
  onlineLearningEnabled: boolean;
  onToggleOnlineLearning: () => void;
  onRlhfVote: (msgId: string, positive: boolean) => void;
  onRequestDpoCompare: (msgId: string) => void;
  onSelectDpoWinner: (msgId: string, winner: 'primary' | 'alternative') => void;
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
  decodingOptions,
  onDecodingOptionsChange,
  onlineLearningEnabled,
  onToggleOnlineLearning,
  onRlhfVote,
  onRequestDpoCompare,
  onSelectDpoWinner,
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
  const [showDecodingGuide, setShowDecodingGuide] = useState(false);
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
      case 'gemini4_reasoning':
        return t.chatStrategyGemini4;
      case 'trained_match':
        return t.chatStrategyMatch;
      default:
        return null;
    }
  }

  const handleSelectMethod = (method: DecodingMethod) => {
    onDecodingOptionsChange({
      ...decodingOptions,
      method,
    });
    if (generationMode === 'weight_only') {
      onGenerationModeChange('generative');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    setInput('');
    onSend(trimmed);
  };

  const activeDesc = t.decodingMethodDescs[decodingOptions.method];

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
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleOnlineLearning}
            title={t.onlineLearningWarning}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              onlineLearningEnabled
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                : 'border-slate-700 bg-slate-800/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t.onlineLearningToggleLabel}: {onlineLearningEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              onGenerationModeChange(
                generationMode === 'gemini4_hydrogen'
                  ? 'adaptive'
                  : 'gemini4_hydrogen'
              )
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              generationMode === 'gemini4_hydrogen'
                ? 'border-violet-400/70 bg-violet-500/20 text-violet-100'
                : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-violet-500/40 hover:text-violet-200'
            }`}
          >
            <Atom className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            <span>Gemini 4 Hydrogen</span>
          </button>
          <select
            aria-label={t.chatStrategy}
            value={generationMode}
            onChange={(e) =>
              onGenerationModeChange(e.target.value as GenerationMode)
            }
            className="rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500/60 focus:outline-none cursor-pointer"
          >
            <option value="gemini4_hydrogen">{t.chatModeGemini4}</option>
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

      {/* 6 Core Decoding Methods Selector Bar */}
      <div className="border-b border-slate-800/80 bg-[#0B1220] px-5 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Sliders className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>{t.decodingMethodsTitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[11px] text-slate-300">
              <span>{t.decodingTempLabel}:</span>
              <input
                type="range"
                min={0.1}
                max={1.5}
                step={0.1}
                value={decodingOptions.temperature}
                disabled={decodingOptions.method === 'greedy'}
                onChange={(e) =>
                  onDecodingOptionsChange({
                    ...decodingOptions,
                    temperature: Number(e.target.value),
                  })
                }
                className="h-1.5 w-20 accent-amber-400 cursor-pointer disabled:opacity-40"
              />
              <span className="font-mono font-semibold text-amber-300 tabular-nums w-6">
                {decodingOptions.method === 'greedy'
                  ? '0.0'
                  : decodingOptions.temperature.toFixed(1)}
              </span>
            </label>
            <button
              type="button"
              onClick={() => setShowDecodingGuide((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2 py-1 text-[11px] text-sky-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{t.decodingGuideBtn}</span>
              {showDecodingGuide ? (
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {ALL_DECODING_METHODS.map((methodKey) => {
            const isActive = decodingOptions.method === methodKey;
            return (
              <button
                key={methodKey}
                type="button"
                onClick={() => handleSelectMethod(methodKey)}
                className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-start transition-colors cursor-pointer ${
                  isActive
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#070B14] text-slate-300 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                <span className="text-[11px] font-semibold leading-tight">
                  {t.decodingMethodNames[methodKey]}
                </span>
                <span
                  className={`mt-0.5 text-[10px] ${
                    isActive ? 'text-emerald-300/90' : 'text-slate-500'
                  }`}
                >
                  {t.decodingMethodBadges[methodKey]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            <strong className="text-slate-200">
              {t.decodingMethodNames[decodingOptions.method]}:
            </strong>{' '}
            {activeDesc.how}
          </span>
          <span className="text-emerald-400/90 font-mono text-[10px]">
            {activeDesc.bestFor}
          </span>
        </div>

        {showDecodingGuide && (
          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3 space-y-2 text-[11px]">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_DECODING_METHODS.map((mKey) => {
                const info = t.decodingMethodDescs[mKey];
                const isActive = decodingOptions.method === mKey;
                return (
                  <div
                    key={mKey}
                    className={`rounded-md border p-2 ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-slate-800/80 bg-[#0B1220]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-semibold text-slate-200">
                      <span>{t.decodingMethodNames[mKey]}</span>
                      <span className="text-[10px] text-sky-400">
                        {t.decodingMethodBadges[mKey]}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-400 leading-relaxed">{info.how}</p>
                    <div className="mt-1.5 flex flex-col gap-0.5 text-[10px]">
                      <span className="text-emerald-400">+ {info.pros}</span>
                      <span className="text-amber-300/90">− {info.cons}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-sky-300 pt-1 border-t border-slate-800">
              {t.decodingSummaryNote}
            </p>
          </div>
        )}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-emerald-400">{t.appName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        {sLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                msg.replyStrategy === 'gemini4_reasoning'
                                  ? 'font-medium text-violet-300'
                                  : 'text-sky-400'
                              }
                            >
                              {sLabel}
                            </span>
                          </>
                        )}
                        {msg.decodingMethod && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-mono">
                              {t.decodingMethodNames[msg.decodingMethod]}
                            </span>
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

                    <p className="whitespace-pre-line text-slate-100">{msg.text}</p>

                    {/* Interactive RLHF (#3) & DPO (#4) Alignment Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRlhfVote(msg.id, true)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 transition-colors cursor-pointer ${
                            msg.feedbackVote === 'up'
                              ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                              : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {msg.feedbackVote === 'up' ? t.rlhfRatedUp : t.rlhfRewardBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRlhfVote(msg.id, false)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 transition-colors cursor-pointer ${
                            msg.feedbackVote === 'down'
                              ? 'border-red-500/60 bg-red-500/20 text-red-300'
                              : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-red-500/40 hover:text-red-300'
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {msg.feedbackVote === 'down' ? t.rlhfRatedDown : t.rlhfPunishBtn}
                          </span>
                        </button>
                        {!msg.dpoPair && (
                          <button
                            type="button"
                            onClick={() => onRequestDpoCompare(msg.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#070B14] px-2 py-0.5 text-sky-300 hover:border-sky-500/50 hover:bg-sky-500/10 transition-colors cursor-pointer"
                          >
                            <Scale className="h-3 w-3" aria-hidden="true" />
                            <span>{t.dpoCompareBtn}</span>
                          </button>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {onlineLearningEnabled
                          ? t.onlineLearningActiveDesc
                          : t.onlineLearningPausedDesc}
                      </span>
                    </div>

                    {msg.dpoPair && (
                      <div className="grid grid-cols-1 gap-2 rounded-md border border-sky-500/30 bg-[#070B14] p-2.5 sm:grid-cols-2 text-xs">
                        <div
                          className={`rounded border p-2 space-y-1.5 ${
                            msg.dpoPair.chosen === 'primary'
                              ? 'border-emerald-500/60 bg-emerald-500/10'
                              : 'border-slate-800 bg-[#0B1220]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-sky-300">
                            <span>{t.dpoPrimaryLabel}</span>
                            {msg.dpoPair.chosen === 'primary' && (
                              <span className="text-emerald-300">{t.dpoChosenBadge}</span>
                            )}
                          </div>
                          <p className="text-slate-200 leading-relaxed">{msg.text}</p>
                          <button
                            type="button"
                            onClick={() => onSelectDpoWinner(msg.id, 'primary')}
                            className="w-full rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            {t.dpoPrimaryLabel}
                          </button>
                        </div>
                        <div
                          className={`rounded border p-2 space-y-1.5 ${
                            msg.dpoPair.chosen === 'alternative'
                              ? 'border-emerald-500/60 bg-emerald-500/10'
                              : 'border-slate-800 bg-[#0B1220]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-amber-300">
                            <span>{t.dpoAltLabel}</span>
                            {msg.dpoPair.chosen === 'alternative' && (
                              <span className="text-emerald-300">{t.dpoChosenBadge}</span>
                            )}
                          </div>
                          <p className="text-slate-200 leading-relaxed">{msg.dpoPair.altText}</p>
                          <button
                            type="button"
                            onClick={() => onSelectDpoWinner(msg.id, 'alternative')}
                            className="w-full rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                          >
                            {t.dpoAltLabel}
                          </button>
                        </div>
                      </div>
                    )}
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
