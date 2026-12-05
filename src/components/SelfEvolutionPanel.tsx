import { BrainCircuit, Sparkles, RefreshCw, MessageSquare } from 'lucide-react';
import type { ModelSnapshot } from '../types/model';

interface SelfEvolutionPanelProps {
  snapshot: ModelSnapshot;
  onToggleAutoEvolve: () => void;
  onRunEvolutionCycle: () => void;
  onAskSelf: () => void;
  onStageGapToTrain: (gapText: string) => void;
}

export function SelfEvolutionPanel({
  snapshot,
  onToggleAutoEvolve,
  onRunEvolutionCycle,
  onAskSelf,
  onStageGapToTrain,
}: SelfEvolutionPanelProps) {
  const report = snapshot.selfReport;
  const isTrained = snapshot.vocabCount >= 2 && snapshot.examplesCount > 0;

  return (
    <section
      id="self-evolution"
      aria-label="التعرّف الذاتي والتطوير التلقائي"
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="flex items-start gap-2.5">
          <BrainCircuit
            className="mt-0.5 h-4 w-4 text-sky-400 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              التعرّف الذاتي وتطوير مهارات الرد والتدريب تلقائياً
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              يفحص النموذج حالته الحية، يعزز الأمثلة الضعيفة دون تكرار الكلمات، ويتطور تلقائياً بعد التدريب والمحادثة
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
            التطوير التلقائي: {report.autoEvolveEnabled ? 'مفعّل' : 'متوقف'}
          </button>

          <button
            type="button"
            onClick={onRunEvolutionCycle}
            disabled={!isTrained}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>دورة تعرّف وتطوير ذاتي</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-800 lg:grid-cols-12 lg:divide-y-0 lg:divide-x lg:divide-x-reverse">
        {/* Self-Recognition & Learned Identity */}
        <div className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-200">
              التعرّف على الذات والوضع الحالي
            </h3>
            <button
              type="button"
              onClick={onAskSelf}
              className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>اسأله في المحادثة: من أنت؟</span>
            </button>
          </div>

          <p className="rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200">
            {report.selfIdentitySummary}
          </p>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-slate-400">مستوى مهارة الرد والتدريب</span>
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
                أقوى الكلمات المرتكزة في الأوزان (دون تكرار):
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#070B14]">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                      <th className="px-3 py-1.5 font-medium">الكلمة</th>
                      <th className="px-3 py-1.5 font-medium">تحديثات الوزن</th>
                      <th className="px-3 py-1.5 font-medium text-left">
                        الخانات النشطة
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
                        <td className="px-3 py-1.5 text-left text-slate-300">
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
                فجوات تعلم مكتشفة من المحادثة (اضغط لإرسالها إلى حقل التدريب):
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
        <div className="lg:col-span-5 bg-[#0E1626]/60 p-5 flex flex-col justify-between gap-4 rounded-b-xl lg:rounded-b-none lg:rounded-bl-xl">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>سجل التطوير التلقائي للمهارات</span>
            </div>

            <div className="grid grid-cols-2 gap-4 border-y border-slate-800/80 py-3">
              <div>
                <div className="text-[11px] text-slate-400">دورات التطوير الذاتي</div>
                <div className="mt-1 font-mono text-xl font-semibold text-sky-400 tabular-nums">
                  {report.evolutionCycles.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">أمثلة ضعيفة مرصودة</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                  {report.weakExamplesCount.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-400 mb-1">آخر إجراء ذاتي:</div>
              <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-xs leading-relaxed text-slate-300">
                {report.lastSelfAction}
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            آلية التطوير الذاتي: بعد كل جلسة تدريب أو محادثة، يرصد النموذج الأمثلة ذات الوزن المنخفض أو الأسئلة التي لم يفهمها جيداً، ويعزز أوزانها في الخانات المحددة تلقائياً مع دمج توقعات المحول عند الرد.
          </p>
        </div>
      </div>
    </section>
  );
}
