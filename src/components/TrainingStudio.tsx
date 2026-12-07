import { useState } from 'react';
import { Atom, BookOpen, Flame, GraduationCap, Layers, Plus, Replace, Search, Sparkles, Square, X } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import {
  ALL_TRAINING_SAMPLES,
  GEMINI4_HYDROGEN_PACK_SAMPLES,
  SAMPLE_CATEGORIES,
  SOFTWARE_PROJECT_PACK_SAMPLES,
  type SampleCategoryId,
} from '../data/trainingSamples';
import type { TrainingMethod, TrainingProgress, WordRepetitionMode } from '../types/model';

const ALL_TRAINING_METHODS: TrainingMethod[] = [
  'self_supervised',
  'supervised',
  'rlhf',
  'dpo',
  'online',
  'gemini4_hydrogen',
];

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
  trainingMethod: TrainingMethod;
  onTrainingMethodChange: (method: TrainingMethod) => void;
  onlineLearningEnabled: boolean;
  onToggleOnlineLearning: () => void;
  progress: TrainingProgress;
  onStartTraining: (customRounds?: number) => void;
  onStopTraining: () => void;
  onSamplesInserted?: (info: {
    mode: 'replace' | 'append';
    count: number;
    categoryLabel: string;
  }) => void;
  lang: AppLanguage;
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
  trainingMethod,
  onTrainingMethodChange,
  onlineLearningEnabled,
  onToggleOnlineLearning,
  progress,
  onStartTraining,
  onStopTraining,
  onSamplesInserted,
  lang,
}: TrainingStudioProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  const [selectedCategory, setSelectedCategory] =
    useState<SampleCategoryId>('all');
  const [startIndex, setStartIndex] = useState<number>(1);
  const [batchSize, setBatchSize] = useState<number>(50);
  const [sampleSearchQuery, setSampleSearchQuery] = useState<string>('');
  const [showAllTrainingMethods, setShowAllTrainingMethods] = useState<boolean>(false);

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
      categoryLabel: `${activeCategory.label}${sampleSearchQuery ? ` (${sampleSearchQuery})` : ''}`,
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
      aria-label={t.trainTitle}
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-100">
            {t.trainTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {t.trainSubtitle}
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
              <span>{t.trainClear}</span>
            </button>
          )}
          <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {t.trainReadyLines(lineCount)}
          </span>
        </div>
      </div>

      {/* Built-in Sample Library Staging Bar */}
      <div className="border-b border-slate-800 bg-[#0E1626] px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <BookOpen className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>
              {t.trainLibraryTitle(ALL_TRAINING_SAMPLES.length)}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {safeStart} - {endIndex} / {maxAvailable}
          </span>
        </div>

        {/* Real-time Sample Search Bar */}
        <div className="relative">
          <span className={`absolute inset-y-0 ${isRtl ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none text-slate-500`}>
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <input
            type="text"
            value={sampleSearchQuery}
            onChange={(e) => {
              setSampleSearchQuery(e.target.value);
              setStartIndex(1);
            }}
            placeholder={t.trainSearchPlaceholder}
            disabled={progress.active}
            className={`w-full rounded-lg border border-slate-700 bg-[#070B14] ${isRtl ? 'pr-9 pl-8' : 'pl-9 pr-8'} py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500/60 focus:outline-none`}
          />
          {sampleSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setSampleSearchQuery('');
                setStartIndex(1);
              }}
              className={`absolute inset-y-0 ${isRtl ? 'left-0 pl-2.5' : 'right-0 pr-2.5'} flex items-center text-slate-400 hover:text-slate-200 cursor-pointer`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={progress.active}
            onClick={() =>
              handleQuickLoadAll(
                GEMINI4_HYDROGEN_PACK_SAMPLES,
                'gemini4_hydrogen',
                'Gemini 4 Hydrogen Pack',
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-violet-400/50 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Atom className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
            <span>
              {t.trainInsertGemini4Pack(GEMINI4_HYDROGEN_PACK_SAMPLES.length)}
            </span>
          </button>

          <button
            type="button"
            disabled={progress.active}
            onClick={() =>
              handleQuickLoadAll(
                ALL_TRAINING_SAMPLES,
                'all',
                'All Samples',
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t.trainInsertAll(ALL_TRAINING_SAMPLES.length)}
            </span>
          </button>

          <button
            type="button"
            disabled={progress.active}
            onClick={() =>
              handleQuickLoadAll(
                SOFTWARE_PROJECT_PACK_SAMPLES,
                'software_project_pack',
                'Software Project Pack',
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t.trainInsertPack(SOFTWARE_PROJECT_PACK_SAMPLES.length)}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor="sample-category"
              className="mb-1 block text-[11px] text-slate-400"
            >
              {t.trainField}
            </label>
            <select
              id="sample-category"
              value={selectedCategory}
              onChange={(e) =>
                handleCategoryChange(e.target.value as SampleCategoryId)
              }
              disabled={progress.active}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none cursor-pointer"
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
              {t.trainFromLine}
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
              {t.trainCount}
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
              {t.trainAll(maxAvailable)}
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
              <span>{t.trainInsertReplace}</span>
            </button>
            <button
              type="button"
              disabled={progress.active}
              onClick={() => handleInsert('append')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/35 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.trainInsertAppend}</span>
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
            {t.trainCorpusLabel}
          </label>
          <textarea
            id="train-corpus"
            value={trainText}
            onChange={(e) => onTrainTextChange(e.target.value)}
            placeholder={t.trainCorpusPlaceholder}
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
              {t.trainSlotsLabel}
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
              {t.trainSlotsDesc}
            </p>
          </div>

          <div>
            <label
              htmlFor="rounds-input"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              {t.trainRoundsLabel}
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
              {t.trainRoundsDesc}
            </p>
          </div>
        </div>

        {/* Word Repetition Policy & Repeat Count Per Word */}
        <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              {t.trainRepetitionTitle}
            </span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {wordRepetitionMode === 'unique'
                ? t.trainRepetitionCurrentUnique
                : t.trainRepetitionCurrentRepeat(maxRepeatsPerWord)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={progress.active}
              onClick={() => onWordRepetitionModeChange('unique')}
              className={`rounded-lg border px-3 py-2 ${isRtl ? 'text-right' : 'text-left'} transition-colors cursor-pointer disabled:opacity-40 ${
                wordRepetitionMode === 'unique'
                  ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold">
                {t.trainSingleWordTitle}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {t.trainSingleWordDesc}
              </div>
            </button>

            <button
              type="button"
              disabled={progress.active}
              onClick={() => onWordRepetitionModeChange('allow_repeat')}
              className={`rounded-lg border px-3 py-2 ${isRtl ? 'text-right' : 'text-left'} transition-colors cursor-pointer disabled:opacity-40 ${
                wordRepetitionMode === 'allow_repeat'
                  ? 'border-sky-500/55 bg-sky-500/15 text-sky-200'
                  : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold">
                {t.trainAllowRepeatTitle}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {t.trainAllowRepeatDesc}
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
                  {t.trainRepeatSizeLabel}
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
                  {t.trainQuickRepeatValues}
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
              {t.trainStrictUniqueNote}
            </p>
          )}
        </div>

        {/* 5 Core Training Methods Selector */}
        <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <GraduationCap className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{t.trainingMethodsTitle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                {t.trainingActiveComboBadge}
              </span>
              <button
                type="button"
                onClick={() => setShowAllTrainingMethods((p) => !p)}
                className="text-[11px] font-medium text-sky-400 hover:text-sky-300 underline-offset-4 hover:underline cursor-pointer"
              >
                {t.trainingGuideBtn}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 xl:grid-cols-6">
            {ALL_TRAINING_METHODS.map((mKey) => {
              const isSelected = trainingMethod === mKey;
              const isGemini4 = mKey === 'gemini4_hydrogen';
              const isDefaultDual =
                mKey === 'self_supervised' || (mKey === 'online' && onlineLearningEnabled);
              return (
                <button
                  key={mKey}
                  type="button"
                  disabled={progress.active}
                  onClick={() => onTrainingMethodChange(mKey)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-start transition-colors cursor-pointer disabled:opacity-40 ${
                    isSelected
                      ? isGemini4
                        ? 'border-violet-400/70 bg-violet-500/15 text-violet-100'
                        : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                      : isGemini4
                        ? 'border-violet-500/35 bg-[#070B14] text-violet-200 hover:border-violet-400/60'
                        : isDefaultDual
                          ? 'border-sky-500/30 bg-[#070B14] text-slate-200 hover:border-sky-400/50'
                          : 'border-slate-800 bg-[#070B14] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="text-[11px] font-semibold leading-tight">
                    {t.trainingMethodNames[mKey]}
                  </span>
                  <span className="mt-1 text-[10px] text-slate-400 leading-tight">
                    {t.trainingMethodWeightEffects[mKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-md border border-slate-800/80 bg-[#070B14] px-3 py-2.5 text-[11px] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`font-semibold ${
                  trainingMethod === 'gemini4_hydrogen'
                    ? 'text-violet-300'
                    : 'text-emerald-300'
                }`}
              >
                {t.trainingMethodNames[trainingMethod]} · {t.trainingMethodStages[trainingMethod]}
              </span>
              <button
                type="button"
                disabled={progress.active}
                onClick={onToggleOnlineLearning}
                className={`rounded border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                  onlineLearningEnabled
                    ? 'border-sky-500/45 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {t.onlineLearningToggleLabel}: {onlineLearningEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <p className="text-slate-300 leading-relaxed">
              {t.trainingMethodDescs[trainingMethod].rule}
            </p>
            <p className="text-sky-300/90 font-mono text-[10px]">
              {t.trainingMethodDescs[trainingMethod].example}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[10px] pt-0.5">
              <span className="text-emerald-400">+ {t.trainingMethodDescs[trainingMethod].pros}</span>
              <span className="text-amber-300/90">− {t.trainingMethodDescs[trainingMethod].cons}</span>
            </div>
          </div>

          {showAllTrainingMethods && (
            <div className="rounded-md border border-slate-800 bg-[#070B14] p-2.5 space-y-1.5 text-[11px]">
              {ALL_TRAINING_METHODS.map((mKey) => (
                <div
                  key={mKey}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/70 pb-1 last:border-b-0 last:pb-0"
                >
                  <span className="font-semibold text-slate-200">
                    {t.trainingMethodNames[mKey]}
                  </span>
                  <span className="text-emerald-400 text-[10px]">
                    {t.trainingMethodWeightEffects[mKey]}
                  </span>
                </div>
              ))}
              <p className="text-[10px] text-sky-300 pt-1">
                {t.trainingSummaryFooterNote}
              </p>
            </div>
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
                ? t.trainTrainingActiveBtn
                : `${t.trainStartBtn} (${t.trainingMethodNames[trainingMethod]})`}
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
                {preset === 1 ? t.trainSingleRoundPreset : t.trainMultiRoundPreset(preset)}
              </button>
            ))}
          </div>
        </div>

        {progress.active && (
          <div className="rounded-lg border border-emerald-500/30 bg-[#070B14] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-emerald-400">
                {t.trainRoundOf(progress.currentRound, progress.totalRounds, progress.slots)}
                {progress.trainingMethod ? ` · ${t.trainingMethodNames[progress.trainingMethod]}` : ''}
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
                {t.trainStepsCount(progress.done, progress.total)}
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
              <span>{t.trainStopBtn}</span>
            </button>
          </div>
        )}

        <div className="mt-auto border-t border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
          <span>{t.trainSlotsFooter(slots)}</span>
          <a
            href="#neural-network"
            className="font-sans text-sky-400 hover:text-sky-300 underline-offset-4 hover:underline"
          >
            {t.trainEditDimensions}
          </a>
          <span>{t.trainRoundsFooter(rounds)}</span>
        </div>
      </div>
    </section>
  );
}
