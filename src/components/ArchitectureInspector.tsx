import { useRef, useState } from 'react';
import { Atom, Download, Upload, RotateCcw, HardDrive, Play } from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import { formatBytesCompact } from '../engine/likeMeEngine';
import type {
  LearnedExample,
  LogEntry,
  ModelSnapshot,
  WarehouseFormatId,
} from '../types/model';

interface ArchitectureInspectorProps {
  snapshot: ModelSnapshot;
  examples: LearnedExample[];
  logs: LogEntry[];
  lang: AppLanguage;
  onExportZip: (format?: WarehouseFormatId) => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
  onClearLogs: () => void;
  onLoadWarehouseReplay?: () => void;
}

export function ArchitectureInspector({
  snapshot,
  examples,
  logs,
  lang,
  onExportZip,
  onImportFile,
  onResetAll,
  onClearLogs,
  onLoadWarehouseReplay,
}: ArchitectureInspectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'arch' | 'examples' | 'warehouse'>('arch');
  const [warehouseMode, setWarehouseMode] = useState<WarehouseFormatId>('gemini4_hydrogen');
  const [confirmReset, setConfirmReset] = useState(false);

  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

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
          ? `${t.inspectorVocab} (${isRtl ? 'أساسية / إجمالي' : 'Base / Total'})`
          : t.inspectorVocab,
      value:
        snapshot.wordRepetitionMode === 'allow_repeat'
          ? `${snapshot.uniqueBaseWordsCount.toLocaleString('en-US')} / ${snapshot.vocabCount.toLocaleString('en-US')}`
          : `${snapshot.vocabCount.toLocaleString('en-US')}`,
    },
    {
      label: t.inspectorRepeatPolicy,
      value:
        snapshot.wordRepetitionMode === 'unique'
          ? (isRtl ? 'كلمة واحدة (1×)' : 'Unique (1×)')
          : (isRtl
              ? `تكرار حتى ${snapshot.maxRepeatsPerWord}× (${snapshot.repeatedVariantsCount} نسخة)`
              : `Up to ${snapshot.maxRepeatsPerWord}× (${snapshot.repeatedVariantsCount} var)`),
    },
    {
      label: t.inspectorSlots,
      value: `${snapshot.perWordSlots.toLocaleString('en-US')}`,
    },
    {
      label: t.inspectorActiveWeights,
      value: snapshot.activeWordSlotsCount.toLocaleString('en-US'),
    },
    {
      label: t.inspectorSharedWeights,
      value: snapshot.sharedTransformerWeights.toLocaleString('en-US'),
    },
    {
      label: t.inspectorTotalWeights,
      value: snapshot.totalWeights.toLocaleString('en-US'),
    },
    {
      label: t.inspectorDimensions,
      value:
        snapshot.totalWeights === 0
          ? `0 (${snapshot.layersCount}×${snapshot.numHeads} · ${snapshot.dim}×${snapshot.hiddenDim})`
          : `${snapshot.layersCount}×${snapshot.numHeads} · ${snapshot.dim}×${snapshot.hiddenDim} · Ctx ${snapshot.contextLength}`,
    },
    {
      label: t.inspectorTrainSteps,
      value: `${snapshot.totalTrain.toLocaleString('en-US')} / ${snapshot.repeatedWordUpdates.toLocaleString('en-US')}`,
    },
    {
      label: t.inspectorTransitions,
      value: `${snapshot.examplesCount.toLocaleString('en-US')} / ${snapshot.transitionsCount.toLocaleString('en-US')}`,
    },
  ];

  return (
    <section
      id="architecture-panel"
      aria-label={t.inspectorTitle}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Architecture & Model Management */}
      <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-800 bg-[#111A2C]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-100">
            {t.inspectorTitle}
          </h2>

          <div
            role="tablist"
            aria-label={t.inspectorTitle}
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
              {t.inspectorTabArch}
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
              {t.inspectorTabExamples(examples.length)}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'warehouse'}
              onClick={() => setActiveTab('warehouse')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'warehouse'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <HardDrive className="h-3 w-3" aria-hidden="true" />
              <span>{t.inspectorTabWarehouse}</span>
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
                {snapshot.wordRepetitionMode === 'unique'
                  ? t.inspectorLawUnique
                  : t.inspectorLawRepeat(snapshot.maxRepeatsPerWord)}
              </p>
            </>
          ) : activeTab === 'examples' ? (
            <div className="max-h-56 overflow-y-auto">
              {examples.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {t.inspectorNoExamples}
                </div>
              ) : (
                <table className={`w-full text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2 font-medium">{t.inspectorTableQuestion}</th>
                      <th className="pb-2 font-medium">{t.inspectorTableAnswer}</th>
                      <th className={`pb-2 font-medium ${isRtl ? 'text-left' : 'text-right'}`}>
                        {t.inspectorTableWeight}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {examples.slice(0, 50).map((ex, index) => (
                      <tr key={index} className="hover:bg-slate-800/30">
                        <td className={`py-2 text-slate-300 ${isRtl ? 'pl-3' : 'pr-3'}`}>
                          {ex.qText || (isRtl ? 'وحدة مباشرة' : 'Direct Unit')}
                        </td>
                        <td className={`py-2 text-slate-100 ${isRtl ? 'pl-3' : 'pr-3'}`}>{ex.aText}</td>
                        <td className={`py-2 font-mono text-emerald-400 tabular-nums ${isRtl ? 'text-left' : 'text-right'}`}>
                          {ex.weight}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070B14] p-1">
                  <button
                    type="button"
                    onClick={() => setWarehouseMode('standard')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      warehouseMode === 'standard'
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.warehouseTabStandard}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWarehouseMode('gemini4_hydrogen')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      warehouseMode === 'gemini4_hydrogen'
                        ? 'bg-violet-500/20 text-violet-100 border border-violet-400/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Atom className="h-3 w-3 text-violet-300" aria-hidden="true" />
                    <span>{t.warehouseTabGemini4}</span>
                  </button>
                </div>
              </div>

              {warehouseMode === 'standard' ? (
                <>
                  <div>
                    <div className="font-semibold text-emerald-300">
                      {t.warehouseTitle}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {t.warehouseSubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseStoredWeights}</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                        {snapshot.warehouseStats.storedSparseWeights.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehousePrunedWeak}</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                        {snapshot.warehouseStats.prunedWeakWeights.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">
                        {t.warehouseSparseSize} / {t.warehouseDenseSize}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                        {formatBytesCompact(snapshot.warehouseStats.estimatedSparseBytes)} /{' '}
                        {formatBytesCompact(snapshot.warehouseStats.estimatedDenseBytes)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseGraphEdges}</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                        {snapshot.warehouseStats.graphNodesCount.toLocaleString('en-US')} /{' '}
                        {snapshot.warehouseStats.graphEdgesCount.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseRagDocs}</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                        {snapshot.warehouseStats.ragDocsCount} docs · {snapshot.examplesCount} units
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <pre
                      dir="ltr"
                      className="overflow-x-auto rounded-lg border border-slate-800 bg-[#070B14] p-2.5 font-mono text-[10px] leading-relaxed text-slate-300"
                    >{`مشروع-50000.zip
├── config.json · vocab.json (${snapshot.vocabCount})
├── /weights/weights_sparse.npz + weights_meta.json
├── /vector/vectors.npy (${snapshot.vocabCount}×${snapshot.dim}) + vector_index.faiss
├── /graph/graph_nodes.csv + graph_edges.csv
├── /rag/docs/* + rag_index.json
├── /cache/kv_cache.bin + memory.json
└── README.md`}</pre>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5 space-y-1">
                      <div className="text-[11px] font-semibold text-sky-300">
                        {t.warehouseBootTitle}
                      </div>
                      <ul className="space-y-0.5 text-[10px] text-slate-400">
                        {t.warehouseBootSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] text-slate-300">
                    <strong className="text-emerald-300">{t.warehouseWhySparseTitle}: </strong>
                    {t.warehouseWhySparseDesc}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-violet-200">
                      <Atom className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                      <span>{t.warehouseGemini4Title}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {t.warehouseGemini4Subtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-lg border border-violet-500/30 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseShardsLabel}</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-violet-300 tabular-nums">
                        {snapshot.warehouseStats.curriculumShardsCount.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-violet-500/30 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseReplayLabel}</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                        {snapshot.warehouseStats.replayBufferCount.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-violet-500/30 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseAlignPairsLabel}</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                        {snapshot.warehouseStats.alignmentPairsCount.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseStoredWeights}</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                        {snapshot.warehouseStats.storedSparseWeights.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">
                        {t.warehouseSparseSize} / {t.warehouseDenseSize}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                        {formatBytesCompact(snapshot.warehouseStats.estimatedSparseBytes)} /{' '}
                        {formatBytesCompact(snapshot.warehouseStats.estimatedDenseBytes)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                      <div className="text-[10px] text-slate-400">{t.warehouseGraphEdges}</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                        {snapshot.warehouseStats.graphNodesCount.toLocaleString('en-US')} /{' '}
                        {snapshot.warehouseStats.graphEdgesCount.toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <pre
                      dir="ltr"
                      className="overflow-x-auto rounded-lg border border-violet-500/30 bg-[#070B14] p-2.5 font-mono text-[10px] leading-relaxed text-violet-100/90"
                    >{`gemini4-hydrogen-warehouse.zip
├── config.json · vocab.json (${snapshot.vocabCount})
├── /training/
│   ├── curriculum_shards.jsonl (${snapshot.warehouseStats.curriculumShardsCount})
│   ├── preference_pairs.jsonl (${snapshot.warehouseStats.alignmentPairsCount})
│   ├── replay_buffer.json (${snapshot.warehouseStats.replayBufferCount})
│   └── checkpoint_manifest.json
├── /weights/weights_sparse.npz + weights_meta.json
├── /vector/ · /graph/ · /rag/ · /cache/`}</pre>
                    <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5 space-y-1">
                      <div className="text-[11px] font-semibold text-violet-300">
                        {t.warehouseGemini4BootTitle}
                      </div>
                      <ul className="space-y-0.5 text-[10px] text-slate-400">
                        {t.warehouseGemini4BootSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onExportZip('gemini4_hydrogen')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.warehouseExportGemini4Btn}</span>
                    </button>

                    {onLoadWarehouseReplay && (
                      <button
                        type="button"
                        onClick={onLoadWarehouseReplay}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/50 bg-violet-500/15 px-3 py-1.5 text-[11px] font-semibold text-violet-100 hover:bg-violet-500/25 transition-colors cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                        <span>{t.warehouseLoadReplayBtn}</span>
                      </button>
                    )}
                  </div>

                  <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 px-3 py-2 text-[11px] text-slate-300">
                    {t.warehouseGemini4Desc}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Model Management Actions */}
        <div className="border-t border-slate-800 px-5 py-4 bg-[#0E1626] rounded-b-xl flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onExportZip(activeTab === 'warehouse' ? warehouseMode : 'standard')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {activeTab === 'warehouse' && warehouseMode === 'gemini4_hydrogen'
                ? t.warehouseExportGemini4Btn
                : t.inspectorExportZip}
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.inspectorImport}</span>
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
              className={`${isRtl ? 'mr-auto' : 'ml-auto'} inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors whitespace-nowrap cursor-pointer`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.inspectorReset}</span>
            </button>
          ) : (
            <div className={`${isRtl ? 'mr-auto' : 'ml-auto'} flex items-center gap-2`}>
              <span className="text-xs text-red-300">{t.inspectorConfirmReset}</span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400 transition-colors cursor-pointer"
              >
                {t.inspectorYesReset}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Operation Log */}
      <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-800 bg-[#111A2C]">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-100">
            {t.inspectorLogsTitle}
          </h2>
          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            {t.inspectorClearLogs}
          </button>
        </div>

        <div className="flex-1 max-h-[290px] overflow-y-auto bg-[#070B14] p-4 font-mono text-xs leading-relaxed space-y-1.5 rounded-b-xl">
          {logs.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              {t.inspectorLogsEmpty}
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
