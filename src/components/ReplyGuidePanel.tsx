import { Atom } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { DecodingMethod, GenerationMode, ModelSnapshot } from '../types/model';

const ORDERED_METHODS: DecodingMethod[] = [
  'greedy',
  'beam_search',
  'random_sampling',
  'top_k',
  'top_p',
  'contrastive_search',
];

interface ReplyGuidePanelProps {
  snapshot: ModelSnapshot;
  lang: AppLanguage;
  activeDecodingMethod?: DecodingMethod;
  activeGenerationMode?: GenerationMode;
}

export function ReplyGuidePanel({
  snapshot,
  lang,
  activeDecodingMethod = 'top_p',
  activeGenerationMode = 'adaptive',
}: ReplyGuidePanelProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  const steps = [
    {
      num: '01',
      title: t.replyGuideStep1Title,
      desc: t.replyGuideStep1Desc(snapshot.contextLength, snapshot.subwordBuckets),
    },
    {
      num: '02',
      title: t.replyGuideStep2Title(snapshot.layersCount),
      desc: t.replyGuideStep2Desc(snapshot.layersCount, snapshot.numHeads),
    },
    {
      num: '03',
      title: t.replyGuideStep3Title,
      desc: t.replyGuideStep3Desc(
        snapshot.layersCount,
        snapshot.dim,
        snapshot.perWordSlots,
        snapshot.replyCapacityTier,
        snapshot.replyIntelligencePercent
      ),
    },
    {
      num: '04',
      title: t.replyGuideStep4Title,
      desc: t.replyGuideStep4Desc,
    },
    {
      num: '05',
      title:
        snapshot.wordRepetitionMode === 'unique'
          ? t.replyGuideStep5TitleUnique
          : t.replyGuideStep5TitleRepeat(snapshot.maxRepeatsPerWord),
      desc:
        snapshot.wordRepetitionMode === 'unique'
          ? t.replyGuideStep5DescUnique
          : t.replyGuideStep5DescRepeat(snapshot.maxRepeatsPerWord),
    },
  ];

  return (
    <aside
      aria-label={t.replyGuideTitle}
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-bold text-slate-100">
          {t.replyGuideTitle}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          {t.replyGuideSubtitle}
        </p>
      </div>

      <ol className="divide-y divide-slate-800/70 px-5 py-2">
        {steps.map((step) => (
          <li key={step.num} className="py-2.5 first:pt-2 last:pb-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums shrink-0">
                {step.num}.
              </span>
              <h3 className="text-xs font-semibold text-slate-100">
                {step.title}
              </h3>
            </div>
            <p className={`mt-1 text-xs leading-relaxed text-slate-400 ${isRtl ? 'pr-6' : 'pl-6'}`}>
              {step.desc}
            </p>
          </li>
        ))}
      </ol>

      {/* Gemini 4 Hydrogen Structured Reply Mode */}
      <div className="border-t border-slate-800 bg-[#0A1122] px-5 py-3">
        <div
          className={`rounded-lg border px-3 py-2.5 ${
            activeGenerationMode === 'gemini4_hydrogen'
              ? 'border-violet-400/60 bg-violet-500/10'
              : 'border-slate-800 bg-[#070B14]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-200">
              <Atom className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              <span>{t.replyGuideGemini4Title}</span>
            </div>
            {activeGenerationMode === 'gemini4_hydrogen' && (
              <span className="font-mono text-[10px] font-semibold text-emerald-300">
                {t.activated}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            {t.replyGuideGemini4Desc}
          </p>
        </div>
      </div>

      {/* 6 Core Decoding Methods Reference Matrix */}
      <div className="border-t border-slate-800 bg-[#0B1220] px-5 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            {t.decodingMethodsTitle}
          </h3>
          <span className="text-[10px] font-mono text-emerald-400">
            {t.decodingMethodNames[activeDecodingMethod]}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          {ORDERED_METHODS.map((mKey) => {
            const info = t.decodingMethodDescs[mKey];
            const isActive = activeDecodingMethod === mKey;
            return (
              <div
                key={mKey}
                className={`flex items-baseline justify-between gap-2 rounded-md border px-2.5 py-1.5 ${
                  isActive
                    ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-800/70 bg-[#070B14] text-slate-300'
                }`}
              >
                <span className="font-semibold shrink-0">
                  {t.decodingMethodNames[mKey]}
                </span>
                <span className="truncate text-[10px] text-slate-400">
                  {info.bestFor}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-auto border-t border-slate-800 bg-[#0E1626] px-5 py-3.5 rounded-b-xl space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
          <span>{t.metricVocab}: {snapshot.vocabCount.toLocaleString('en-US')}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{snapshot.examplesCount.toLocaleString('en-US')} examples</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{snapshot.transitionsCount.toLocaleString('en-US')} transitions</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          {t.replyGuideFooterTip}
        </p>
      </div>
    </aside>
  );
}
