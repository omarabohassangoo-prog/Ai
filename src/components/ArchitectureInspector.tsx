import { useRef, useState } from 'react';
import { Download, Upload, RotateCcw } from 'lucide-react';
import type { LearnedExample, LogEntry, ModelSnapshot } from '../types/model';

interface ArchitectureInspectorProps {
  snapshot: ModelSnapshot;
  examples: LearnedExample[];
  logs: LogEntry[];
  onExportZip: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
  onClearLogs: () => void;
}

export function ArchitectureInspector({
  snapshot,
  examples,
  logs,
  onExportZip,
  onImportFile,
  onResetAll,
  onClearLogs,
}: ArchitectureInspectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'arch' | 'examples'>('arch');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  const specs = [
    {
      label:
        snapshot.wordRepetitionMode === 'allow_repeat'
          ? 'المفردات (أساسية / إجمالي النسخ)'
          : 'المفردات (Vocab)',
      value:
        snapshot.wordRepetitionMode === 'allow_repeat'
          ? `${snapshot.uniqueBaseWordsCount.toLocaleString('en-US')} / ${snapshot.vocabCount.toLocaleString('en-US')}`
          : `${snapshot.vocabCount.toLocaleString('en-US')} كلمة`,
    },
    {
      label: 'سياسة التكرار لكل كلمة',
      value:
        snapshot.wordRepetitionMode === 'unique'
          ? 'كلمة واحدة (1×)'
          : `تكرار حتى ${snapshot.maxRepeatsPerWord}× (${snapshot.repeatedVariantsCount} نسخة)`,
    },
    {
      label: 'خانات الوزن لكل مدخل',
      value: `${snapshot.perWordSlots.toLocaleString('en-US')} خانة`,
    },
    {
      label: 'الأوزان النشطة المعدلة',
      value: snapshot.activeWordSlotsCount.toLocaleString('en-US'),
    },
    {
      label: 'أوزان المحول المشتركة',
      value: snapshot.sharedTransformerWeights.toLocaleString('en-US'),
    },
    {
      label: 'إجمالي خانات الوزن',
      value: snapshot.totalWeights.toLocaleString('en-US'),
    },
    {
      label: 'أبعاد وبنية المحول',
      value:
        snapshot.totalWeights === 0
          ? `0 مهيأة (${snapshot.layersCount}×${snapshot.numHeads} · بُعد ${snapshot.dim}×${snapshot.hiddenDim})`
          : `${snapshot.layersCount}×${snapshot.numHeads} · بُعد ${snapshot.dim}×${snapshot.hiddenDim} · سياق ${snapshot.contextLength}`,
    },
    {
      label: 'خطوات التدريب / تحديثات السياق',
      value: `${snapshot.totalTrain.toLocaleString('en-US')} / ${snapshot.repeatedWordUpdates.toLocaleString('en-US')}`,
    },
    {
      label: 'الأمثلة / الانتقالات',
      value: `${snapshot.examplesCount.toLocaleString('en-US')} / ${snapshot.transitionsCount.toLocaleString('en-US')}`,
    },
  ];

  return (
    <section
      id="architecture-panel"
      aria-label="فحص البنية وسجل العمليات"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch"
    >
      {/* Left / Right in RTL: Architecture & Model Management */}
      <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-800 bg-[#111A2C]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-100">
            حالة البنية والأمثلة المتعلمة
          </h2>

          <div
            role="tablist"
            aria-label="أقسام فحص النموذج"
            className="flex items-center gap-1 rounded-lg bg-[#070B14] p-1 border border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'arch'}
              onClick={() => setActiveTab('arch')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'arch'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              مواصفات البنية
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'examples'}
              onClick={() => setActiveTab('examples')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'examples'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              الأمثلة ({examples.length})
            </button>
          </div>
        </div>

        <div className="flex-1 p-5">
          {activeTab === 'arch' ? (
            <>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                {specs.map((item) => (
                  <div
                    key={item.label}
                    className="border-b border-slate-800/70 pb-2.5"
                  >
                    <div className="text-[11px] text-slate-400">{item.label}</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                قانون التوليد الصارم: {snapshot.wordRepetitionMode === 'unique'
                  ? 'الكلمة لا تتكرر في القاموس، وتستخرج الردود من الخانات السياقية ومسار الانتقالات مع منع التكرار.'
                  : `يُسمح بإنشاء حتى ${snapshot.maxRepeatsPerWord} نسخ سياقية للكلمة عند اختلاف محيطها، وتُدمج تنبؤاتها النظيفة عند توليد الرد.`}
              </p>
            </>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              {examples.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  لا توجد أمثلة مدربة بعد — ابدأ بتدريب النموذج لعرض الأوزان والأمثلة هنا
                </div>
              ) : (
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2 font-medium">السؤال / المدخل</th>
                      <th className="pb-2 font-medium">الرد المتعلم</th>
                      <th className="pb-2 text-left font-medium">الوزن</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {examples.slice(0, 50).map((ex, index) => (
                      <tr key={index} className="hover:bg-slate-800/30">
                        <td className="py-2 pl-3 text-slate-300">
                          {ex.qText || 'وحدة مباشرة'}
                        </td>
                        <td className="py-2 pl-3 text-slate-100">{ex.aText}</td>
                        <td className="py-2 text-left font-mono text-emerald-400 tabular-nums">
                          {ex.weight}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {/* Model Management Actions */}
        <div className="border-t border-slate-800 px-5 py-4 bg-[#0E1626] rounded-b-xl flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportZip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تصدير النموذج (ZIP)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>استيراد نموذج (.json / .zip)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.zip"
            onChange={handleFileChange}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصفير — ارجع فارغ</span>
            </button>
          ) : (
            <div className="mr-auto flex items-center gap-2">
              <span className="text-xs text-red-300">تأكيد التصفير؟</span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400 transition-colors cursor-pointer"
              >
                نعم، صفّر
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Operation Log */}
      <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-800 bg-[#111A2C]">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-100">
            سجل التدريب والاستدلال
          </h2>
          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            مسح السجل
          </button>
        </div>

        <div className="flex-1 max-h-[290px] overflow-y-auto bg-[#070B14] p-4 font-mono text-xs leading-relaxed space-y-1.5 rounded-b-xl">
          {logs.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              السجل فارغ
            </div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className={`flex items-start gap-2 ${
                  entry.level === 'error'
                    ? 'text-red-400'
                    : entry.level === 'warn'
                      ? 'text-amber-300'
                      : entry.level === 'success'
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                }`}
              >
                <span className="shrink-0 text-slate-500 tabular-nums">
                  [{entry.timestamp}]
                </span>
                <span className="break-words">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
