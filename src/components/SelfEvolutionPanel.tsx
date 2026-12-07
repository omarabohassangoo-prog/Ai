import { memo } from 'react';
import { BrainCircuit, Sparkles, RefreshCw, MessageSquare } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { ModelSnapshot } from '../types/model';

interface SelfEvolutionPanelProps {
  snapshot: ModelSnapshot;
  onToggleAutoEvolve: () => void;
  onRunEvolutionCycle: () => void;
  onAskSelf: () => void;
  onStageGapToTrain: (gapText: string) => void;
  lang: AppLanguage;
}

export const SelfEvolutionPanel = memo(function SelfEvolutionPanel({
  snapshot,
  onToggleAutoEvolve,
  onRunEvolutionCycle,
  onAskSelf,
  onStageGapToTrain,
  lang,
}: SelfEvolutionPanelProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';
  const report = snapshot.selfReport;
  const isTrained = snapshot.vocabCount >= 2 && snapshot.examplesCount > 0;

  return (
    <section
      id="self-evolution"
      aria-label={t.selfEvoTitle}
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="flex items-start gap-2.5">
          <BrainCircuit
            className="mt-0.5 h-4 w-4 text-sky-400 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              {t.selfEvoTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {t.selfEvoSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoEvolve}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              report.autoEvolveEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            {report.autoEvolveEnabled ? t.selfEvoStatusActive : t.selfEvoStatusPaused}
          </button>

          <button
            type="button"
            onClick={onRunEvolutionCycle}
            disabled={!isTrained}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.selfEvoRunCycle}</span>
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 divide-y divide-slate-800 lg:grid-cols-12 lg:divide-y-0 ${isRtl ? 'lg:divide-x lg:divide-x-reverse' : 'lg:divide-x'}`}>
        {/* Self-Recognition & Learned Identity */}
        <div className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-200">
              {isRtl ? 'التعرّف على الذات والوضع الحالي' : 'Self-Recognition & Status'}
            </h3>
            <button
              type="button"
              onClick={onAskSelf}
              className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.selfEvoAskSelf}</span>
            </button>
          </div>

          <p className="rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200">
            {report.selfIdentitySummary}
          </p>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-slate-400">{isRtl ? 'مستوى مهارة الرد والتدريب' : 'Neural Skill Level'}</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {report.skillLevel}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-200"
                style={{ width: `${report.skillLevel}%` }}
              />
            </div>
          </div>

          {report.topWords.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] text-slate-400">
                {isRtl ? 'أقوى الكلمات المرتكزة في الأوزان (دون تكرار):' : 'Top Salient Trained Tokens in Weights:'}
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#070B14]">
                <table className={`w-full ${isRtl ? 'text-right' : 'text-left'} text-xs`}>
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                      <th className="px-3 py-1.5 font-medium">{isRtl ? 'الكلمة' : 'Token'}</th>
                      <th className="px-3 py-1.5 font-medium">{isRtl ? 'تحديثات الوزن' : 'Weight Updates'}</th>
                      <th className={`px-3 py-1.5 font-medium ${isRtl ? 'text-left' : 'text-right'}`}>
                        {isRtl ? 'الخانات النشطة' : 'Active Slots'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {report.topWords.map((item) => (
                      <tr key={item.word}>
                        <td className="px-3 py-1.5 font-sans text-slate-200">
                          {item.word}
                        </td>
                        <td className="px-3 py-1.5 text-emerald-400">
                          {item.hits.toLocaleString('en-US')}
                        </td>
                        <td className={`px-3 py-1.5 ${isRtl ? 'text-left' : 'text-right'} text-slate-300`}>
                          {item.activeSlots.toLocaleString('en-US')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {report.learningGaps.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] text-slate-400">
                {t.selfEvoGapsTitle}:
              </div>
              <div className="flex flex-wrap gap-2">
                {report.learningGaps.map((gap) => (
                  <button
                    key={gap}
                    type="button"
                    onClick={() => onStageGapToTrain(gap)}
                    className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
                  >
                    + {gap}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Autonomous Skill Evolution Metrics & Action */}
        <div className={`lg:col-span-5 bg-[#0E1626]/60 p-5 flex flex-col justify-between gap-4 rounded-b-xl lg:rounded-b-none ${isRtl ? 'lg:rounded-bl-xl' : 'lg:rounded-br-xl'}`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{isRtl ? 'سجل التطوير التلقائي للمهارات' : 'Autonomous Evolution Log'}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 border-y border-slate-800/80 py-3">
              <div>
                <div className="text-[11px] text-slate-400">{t.selfEvoMetricsEvolved}</div>
                <div className="mt-1 font-mono text-xl font-semibold text-sky-400 tabular-nums">
                  {report.evolutionCycles.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t.selfEvoMetricsWeak}</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                  {report.weakExamplesCount.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-400 mb-1">{isRtl ? 'آخر إجراء ذاتي:' : 'Last Self Action:'}</div>
              <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-300">
                {report.lastSelfAction}
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            {isRtl
              ? 'آلية التطوير الذاتي: بعد كل جلسة تدريب أو محادثة، يرصد النموذج الأمثلة ذات الوزن المنخفض أو الأسئلة التي لم يفهمها جيداً، ويعزز أوزانها في الخانات المحددة تلقائياً مع دمج توقعات المحول عند الرد.'
              : 'Autonomous Evolution: After each training or conversation session, the model tracks low-weight examples or unanswered queries, reinforcing designated slot weights while fusing Transformer logits upon response.'}
          </p>
        </div>
      </div>
    </section>
  );
});
