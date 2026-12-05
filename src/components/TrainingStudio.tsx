import { useState } from 'react';
import { BookOpen, Flame, Layers, Plus, Replace, Search, Sparkles, Square, X } from 'lucide-react';
import {
  ALL_TRAINING_SAMPLES,
  SAMPLE_CATEGORIES,
  SOFTWARE_PROJECT_PACK_SAMPLES,
  type SampleCategoryId,
} from '../data/trainingSamples';
import type { TrainingProgress, WordRepetitionMode } from '../types/model';

interface TrainingStudioProps {
  trainText: string;
  onTrainTextChange: (value: string) => void;
  slots: number;
  onSlotsChange: (value: number) => void;
  rounds: number;
  onRoundsChange: (value: number) => void;
  wordRepetitionMode: WordRepetitionMode;
  onWordRepetitionModeChange: (mode: WordRepetitionMode) => void;
  maxRepeatsPerWord: number;
  onMaxRepeatsPerWordChange: (value: number) => void;
  progress: TrainingProgress;
  onStartTraining: (customRounds?: number) => void;
  onStopTraining: () => void;
  onSamplesInserted?: (info: {
    mode: 'replace' | 'append';
    count: number;
    categoryLabel: string;
  }) => void;
}

export function TrainingStudio({
  trainText,
  onTrainTextChange,
  slots,
  onSlotsChange,
  rounds,
  onRoundsChange,
  wordRepetitionMode,
  onWordRepetitionModeChange,
  maxRepeatsPerWord,
  onMaxRepeatsPerWordChange,
  progress,
  onStartTraining,
  onStopTraining,
  onSamplesInserted,
}: TrainingStudioProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<SampleCategoryId>('all');
  const [startIndex, setStartIndex] = useState<number>(1);
  const [batchSize, setBatchSize] = useState<number>(50);
  const [sampleSearchQuery, setSampleSearchQuery] = useState<string>('');

  const activeCategory =
    SAMPLE_CATEGORIES.find((c) => c.id === selectedCategory) ??
    SAMPLE_CATEGORIES[0];

  const filteredItems = sampleSearchQuery.trim()
    ? activeCategory.items.filter((item) =>
        item.toLowerCase().includes(sampleSearchQuery.toLowerCase().trim())
      )
    : activeCategory.items;

  const maxAvailable = filteredItems.length;

  const safeStart = Math.max(1, Math.min(maxAvailable || 1, startIndex || 1));
  const safeCount = Math.max(1, Math.min(maxAvailable - safeStart + 1, batchSize || 1));
  const endIndex = safeStart + safeCount - 1;

  const lineCount = trainText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 2).length;

  const handleCategoryChange = (nextId: SampleCategoryId) => {
    setSelectedCategory(nextId);
    setStartIndex(1);
    setSampleSearchQuery('');
    const nextCat =
      SAMPLE_CATEGORIES.find((c) => c.id === nextId) ?? SAMPLE_CATEGORIES[0];
    if (batchSize > nextCat.items.length) {
      setBatchSize(nextCat.items.length);
    }
  };

  const handleInsert = (mode: 'replace' | 'append') => {
    const slice = filteredItems.slice(safeStart - 1, endIndex);
    if (slice.length === 0) return;

    const joined = slice.join('\n');
    if (mode === 'replace' || !trainText.trim()) {
      onTrainTextChange(joined);
    } else {
      onTrainTextChange(`${trainText.trimEnd()}\n${joined}`);
    }

    if (mode === 'append' && endIndex < maxAvailable) {
      setStartIndex(endIndex + 1);
    }

    onSamplesInserted?.({
      mode,
      count: slice.length,
      categoryLabel: `${activeCategory.label}${sampleSearchQuery ? ` (بحث: "${sampleSearchQuery}")` : ''}`,
    });
  };

  const handleQuickLoadAll = (
    items: string[],
    categoryId: SampleCategoryId,
    label: string,
  ) => {
    if (items.length === 0) return;
    setSelectedCategory(categoryId);
    setStartIndex(1);
    setBatchSize(items.length);
    setSampleSearchQuery('');
    onTrainTextChange(items.join('\n'));
    onSamplesInserted?.({
      mode: 'replace',
      count: items.length,
      categoryLabel: label,
    });
  };

  return (
    <section
      id="training-studio"
      aria-label="استوديو التدريب وتعديل الأوزان"
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-100">
            استوديو التدريب (وزن فقط)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            كل سطر يمثل وحدة كاملة — التدريب ينشئ ويحدّث خانات وزن كل كلمة (وزن فقط)
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {trainText.length > 0 && !progress.active && (
            <button
              type="button"
              onClick={() => onTrainTextChange('')}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تفريغ</span>
            </button>
          )}
          <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {lineCount.toLocaleString('en-US')} سطر جاهز
          </span>
        </div>
      </div>

      {/* Built-in Sample Library Staging Bar */}
      <div className="border-b border-slate-800 bg-[#0E1626] px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <BookOpen className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>
              مكتبة عينات التدريب ({ALL_TRAINING_SAMPLES.length.toLocaleString('en-US')} نص متنوع)
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            المحدد: من {safeStart} إلى {endIndex} (أصل {maxAvailable})
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          {activeCategory.description}
        </p>

        <div className="relative">
          <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-500">
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <input
            type="text"
            value={sampleSearchQuery}
            onChange={(e) => {
              setSampleSearchQuery(e.target.value);
              setStartIndex(1);
            }}
            placeholder="ابحث في عينات التدريب حسب الكلمة أو العبارة..."
            disabled={progress.active}
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] pr-9 pl-8 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500/60 focus:outline-none"
          />
          {sampleSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setSampleSearchQuery('');
                setStartIndex(1);
              }}
              className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={progress.active}
            onClick={() =>
              handleQuickLoadAll(
                ALL_TRAINING_SAMPLES,
                'all',
                'جميع العينات الكاملة',
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              إدراج جميع العينات ({ALL_TRAINING_SAMPLES.length.toLocaleString('en-US')})
            </span>
          </button>

          <button
            type="button"
            disabled={progress.active}
            onClick={() =>
              handleQuickLoadAll(
                SOFTWARE_PROJECT_PACK_SAMPLES,
                'software_project_pack',
                'حزمة تصميم المشاريع البرمجية المتكاملة',
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              حزمة تصميم المشاريع ({SOFTWARE_PROJECT_PACK_SAMPLES.length.toLocaleString('en-US')})
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor="sample-category"
              className="mb-1 block text-[11px] text-slate-400"
            >
              المجال
            </label>
            <select
              id="sample-category"
              value={selectedCategory}
              onChange={(e) =>
                handleCategoryChange(e.target.value as SampleCategoryId)
              }
              disabled={progress.active}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
            >
              {SAMPLE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label} ({cat.items.length})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="sample-start"
              className="mb-1 block text-[11px] text-slate-400"
            >
              من سطر
            </label>
            <input
              id="sample-start"
              type="number"
              min={1}
              max={maxAvailable}
              value={startIndex}
              disabled={progress.active}
              onChange={(e) => setStartIndex(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500/60 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="sample-count"
              className="mb-1 block text-[11px] text-slate-400"
            >
              العدد
            </label>
            <input
              id="sample-count"
              type="number"
              min={1}
              max={maxAvailable}
              value={batchSize}
              disabled={progress.active}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[10, 50, 100, 250].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={progress.active || preset > maxAvailable}
                onClick={() => setBatchSize(preset)}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors cursor-pointer disabled:opacity-40 ${
                  batchSize === preset
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
                }`}
              >
                {preset}
              </button>
            ))}
            <button
              type="button"
              disabled={progress.active}
              onClick={() => {
                setStartIndex(1);
                setBatchSize(maxAvailable);
              }}
              className={`rounded-md border px-2.5 py-1 text-[11px] transition-colors cursor-pointer disabled:opacity-40 ${
                batchSize === maxAvailable && safeStart === 1
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
              }`}
            >
              الكل ({maxAvailable})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={progress.active}
              onClick={() => handleInsert('replace')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-sky-500/40 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Replace className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>إدراج كبديل</span>
            </button>
            <button
              type="button"
              disabled={progress.active}
              onClick={() => handleInsert('append')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/35 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إضافة للحالي</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <label
            htmlFor="train-corpus"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            نص التدريب (النموذج فارغ تماماً — أنت من يعلمه أو يدرج من المكتبة)
          </label>
          <textarea
            id="train-corpus"
            value={trainText}
            onChange={(e) => onTrainTextChange(e.target.value)}
            placeholder="الصق هنا نص التدريب الخاص بك أو أدرج دفعة من المكتبة أعلاه... مثال:&#10;كيف حالك؟ بخير والحمد لله كيفك انت&#10;وش تسوي؟ اشرح لك خطوة خطوة"
            rows={7}
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="slots-input"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              عدد خانات الوزن لكل كلمة
            </label>
            <input
              id="slots-input"
              type="number"
              min={100}
              max={1000000}
              step={1000}
              value={slots}
              onChange={(e) => onSlotsChange(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums focus:border-emerald-500/60 focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {[500, 5000, 50000, 200000, 1000000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={progress.active}
                  onClick={() => onSlotsChange(preset)}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors cursor-pointer disabled:opacity-40 ${
                    slots === preset
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700/80 bg-[#070B14] text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {preset >= 1000 ? `${preset / 1000}K` : preset}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              كل كلمة تمتلك هذا العدد من خانات الوزن — زيادته تطوّر عمق الربط والرد تلقائياً
            </p>
          </div>

          <div>
            <label
              htmlFor="rounds-input"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              عدد الجولات (Rounds)
            </label>
            <input
              id="rounds-input"
              type="number"
              min={1}
              max={1000}
              step={1}
              value={rounds}
              onChange={(e) => onRoundsChange(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums focus:border-emerald-500/60 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              1 = مرة واحدة · 3 = تثبيت الاختصار بدون تصفير
            </p>
          </div>
        </div>

        {/* Word Repetition Policy & Repeat Count Per Word */}
        <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              سياسة تكرار الكلمة في القاموس وتحسين الرد
            </span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {wordRepetitionMode === 'unique'
                ? 'الحالي: كلمة واحدة فقط (1/كلمة)'
                : `الحالي: السماح بالتكرار (حتى ${Math.max(2, Math.min(50, maxRepeatsPerWord || 2))} نسخة/كلمة)`}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={progress.active}
              onClick={() => onWordRepetitionModeChange('unique')}
              className={`rounded-lg border px-3 py-2 text-right transition-colors cursor-pointer disabled:opacity-40 ${
                wordRepetitionMode === 'unique'
                  ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold">
                كلمة واحدة (تحديث الوزن فقط)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                تُحفظ الكلمة مرة واحدة وتُضبط خانات السياق مع منع التكرار في الرد
              </div>
            </button>

            <button
              type="button"
              disabled={progress.active}
              onClick={() => onWordRepetitionModeChange('allow_repeat')}
              className={`rounded-lg border px-3 py-2 text-right transition-colors cursor-pointer disabled:opacity-40 ${
                wordRepetitionMode === 'allow_repeat'
                  ? 'border-sky-500/55 bg-sky-500/15 text-sky-200'
                  : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold">
                السماح بالتكرار لكل كلمة (تعدد المعاني)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                ينشئ نسخاً سياقية للكلمة عند اختلاف المعنى ويرجّح المعنى المطابق في الرد
              </div>
            </button>
          </div>

          {wordRepetitionMode === 'allow_repeat' ? (
            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800/80 pt-3 sm:grid-cols-12 items-center">
              <div className="sm:col-span-5">
                <label
                  htmlFor="max-repeats-input"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  حجم التكرار المسموح لكل كلمة (2 – 50)
                </label>
                <input
                  id="max-repeats-input"
                  type="number"
                  min={2}
                  max={50}
                  step={1}
                  disabled={progress.active}
                  value={maxRepeatsPerWord}
                  onChange={(e) => onMaxRepeatsPerWordChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500/60 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-7">
                <div className="mb-1 text-[11px] text-slate-400">
                  قيم سريعة لحجم التكرار لكل كلمة
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[2, 3, 5, 10, 20].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={progress.active}
                      onClick={() => onMaxRepeatsPerWordChange(preset)}
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors cursor-pointer disabled:opacity-40 ${
                        maxRepeatsPerWord === preset
                          ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                          : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {preset}×
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 border-t border-slate-800/80 pt-2">
              الوضع الصارم: الكلمة تبقى واحدة دائماً في القاموس، وعند الرد يرفع المحرك وزن الخانات السياقية ويشدد منع تكرار الكلمات.
            </p>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onStartTraining()}
            disabled={progress.active}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>
              {progress.active
                ? 'جارٍ التدريب...'
                : 'بدء التدريب حسب الخانات والجولات'}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            {[1, 3, 30].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={progress.active}
                onClick={() => onStartTraining(preset)}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-sky-500/40 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                {preset === 1 ? 'جولة 1' : `جولات ${preset}`}
              </button>
            ))}
          </div>
        </div>

        {progress.active && (
          <div className="rounded-lg border border-emerald-500/30 bg-[#070B14] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-emerald-400">
                جولة {progress.currentRound} من {progress.totalRounds} ·{' '}
                {progress.slots.toLocaleString('en-US')} خانة/كلمة
              </span>
              <span className="font-mono text-slate-200 tabular-nums">
                {progress.percent}%
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
              <span>
                {progress.done.toLocaleString('en-US')} /{' '}
                {progress.total.toLocaleString('en-US')} خطوة
              </span>
              <span>
                Loss:{' '}
                {progress.currentLoss !== null
                  ? progress.currentLoss.toFixed(3)
                  : '—'}
              </span>
            </div>

            <button
              type="button"
              onClick={onStopTraining}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 transition-colors cursor-pointer"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إيقاف التدريب</span>
            </button>
          </div>
        )}

        <div className="mt-auto border-t border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
          <span>خانات وزن كل كلمة: {slots.toLocaleString('en-US')}</span>
          <a
            href="#neural-network"
            className="font-sans text-sky-400 hover:text-sky-300 underline-offset-4 hover:underline"
          >
            تعديل أبعاد الشبكة
          </a>
          <span>الجولات الحالية: {rounds}</span>
        </div>
      </div>
    </section>
  );
}
