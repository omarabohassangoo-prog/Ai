import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { ModelSnapshot, TrainingMethod } from '../types/model';

const ORDERED_TRAINING_METHODS: TrainingMethod[] = [
  'self_supervised',
  'supervised',
  'rlhf',
  'dpo',
  'online',
  'gemini4_hydrogen',
];

interface TrainingGuidePanelProps {
  snapshot: ModelSnapshot;
  lang: AppLanguage;
  activeTrainingMethod?: TrainingMethod;
}

export function TrainingGuidePanel({
  snapshot,
  lang,
  activeTrainingMethod = 'self_supervised',
}: TrainingGuidePanelProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  const steps = [
    {
      num: '01',
      title: t.trainingGuideStep1Title,
      desc: t.trainingGuideStep1Desc,
    },
    {
      num: '02',
      title: t.trainingGuideStep2Title,
      desc: t.trainingGuideStep2Desc,
    },
    {
      num: '03',
      title:
        snapshot.wordRepetitionMode === 'unique'
          ? t.trainingGuideStep3TitleUnique
          : t.trainingGuideStep3TitleRepeat(snapshot.maxRepeatsPerWord),
      desc:
        snapshot.wordRepetitionMode === 'unique'
          ? t.trainingGuideStep3DescUnique(snapshot.perWordSlots)
          : t.trainingGuideStep3DescRepeat(snapshot.maxRepeatsPerWord, snapshot.perWordSlots),
    },
    {
      num: '04',
      title: t.trainingGuideStep4Title(snapshot.layersCount, snapshot.numHeads),
      desc: t.trainingGuideStep4Desc(
        snapshot.layersCount,
        snapshot.numHeads,
        snapshot.dim,
        snapshot.hiddenDim,
        snapshot.subwordBuckets,
        snapshot.contextLength
      ),
    },
    {
      num: '05',
      title: t.trainingGuideStep5Title(snapshot.layersCount),
      desc: t.trainingGuideStep5Desc(snapshot.layersCount),
    },
  ];

  return (
    <aside
      aria-label={t.trainingGuideTitle}
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-bold text-slate-100">
          {t.trainingGuideTitle}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          {t.trainingGuideSubtitle}
        </p>
      </div>

      <ol className="divide-y divide-slate-800/70 px-5 py-2">
        {steps.map((step) => (
          <li key={step.num} className="py-3 first:pt-2 last:pb-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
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

      {/* 5 Core Training Methods Summary Matrix */}
      <div className="border-t border-slate-800 px-5 py-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            {t.trainingMethodSummaryTitle}
          </h3>
          <span className="text-[10px] font-medium text-emerald-300">
            {t.trainingActiveComboBadge}
          </span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#070B14]">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="px-2.5 py-1.5 text-start font-medium">{t.trainingSummaryOrderLabel}</th>
                <th className="px-2.5 py-1.5 text-start font-medium">{t.trainingSummaryMethodLabel}</th>
                <th className="px-2.5 py-1.5 text-start font-medium">{t.trainingSummaryEffectLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {ORDERED_TRAINING_METHODS.map((mKey, idx) => {
                const isActive = activeTrainingMethod === mKey;
                const isGemini4 = mKey === 'gemini4_hydrogen';
                const isDefaultCombo =
                  mKey === 'self_supervised' || (mKey === 'online' && snapshot.onlineLearningEnabled);
                return (
                  <tr
                    key={mKey}
                    className={
                      isActive
                        ? isGemini4
                          ? 'bg-violet-500/15 text-violet-200'
                          : 'bg-emerald-500/10 text-emerald-200'
                        : isGemini4
                          ? 'bg-violet-500/5 text-violet-100'
                          : isDefaultCombo
                            ? 'bg-sky-500/5 text-slate-200'
                            : 'text-slate-300'
                    }
                  >
                    <td
                      className={`px-2.5 py-1.5 font-mono ${
                        isGemini4 ? 'text-violet-300' : 'text-emerald-400'
                      }`}
                    >
                      #{idx + 1}
                    </td>
                    <td className="px-2.5 py-1.5 font-medium">{t.trainingMethodNames[mKey]}</td>
                    <td className="px-2.5 py-1.5 text-slate-400">{t.trainingMethodWeightEffects[mKey]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-sky-300/90 leading-relaxed">
          {t.trainingSummaryFooterNote}
        </p>
      </div>

      <div className="mt-auto border-t border-slate-800 bg-[#0E1626] px-5 py-3.5 rounded-b-xl space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
          <span>
            {t.trainSlotsFooter(snapshot.perWordSlots)}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Dim: {snapshot.dim} × {snapshot.hiddenDim} ({snapshot.numHeads} heads)
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>Context: {snapshot.contextLength}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>AdamW: 0.008</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          {t.trainingGuideFooterTip}
        </p>
      </div>
    </aside>
  );
}
