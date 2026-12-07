import { memo, useRef, useState } from 'react';
import {
  Atom,
  Download,
  Upload,
  RotateCcw,
  HardDrive,
  Play,
  FolderOpen,
  RefreshCw,
  Save,
  Trash2,
  FileText,
  Archive,
} from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import { formatBytesCompact } from '../engine/likeMeEngine';
import { getZipDownloadUrl } from '../services/diskWarehouse';
import type {
  DiskWarehouseStatus,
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
  diskStatus?: DiskWarehouseStatus | null;
  isDiskSyncing?: boolean;
  onExportZip: (format?: WarehouseFormatId) => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
  onClearLogs: () => void;
  onLoadWarehouseReplay?: () => void;
  onSaveDiskWarehouse?: (format: WarehouseFormatId) => void;
  onReloadDiskWarehouse?: () => void;
  onClearDiskWarehouse?: () => void;
  onPreviewDiskFile?: (relPath: string) => Promise<string>;
  onSaveZipToFolder?: (format: WarehouseFormatId) => void;
  onRestoreZipFromFolder?: (filename: string) => void;
  onDeleteZipFromFolder?: (filename: string) => void;
  onSaveTrainingFolder?: () => void;
  onClearTrainingFolder?: () => void;
  onPreviewTrainingFile?: (relPath: string) => Promise<string>;
  onPreviewAppStateFile?: (relPath: string) => Promise<string>;
  onPreviewReportFile?: (relPath: string) => Promise<string>;
  onClearReportsFolder?: () => void;
}

export const ArchitectureInspector = memo(function ArchitectureInspector({
  snapshot,
  examples,
  logs,
  lang,
  diskStatus,
  isDiskSyncing = false,
  onExportZip,
  onImportFile,
  onResetAll,
  onClearLogs,
  onLoadWarehouseReplay,
  onSaveDiskWarehouse,
  onReloadDiskWarehouse,
  onClearDiskWarehouse,
  onPreviewDiskFile,
  onSaveZipToFolder,
  onRestoreZipFromFolder,
  onDeleteZipFromFolder,
  onSaveTrainingFolder,
  onClearTrainingFolder,
  onPreviewTrainingFile,
  onPreviewAppStateFile,
  onPreviewReportFile,
  onClearReportsFolder,
}: ArchitectureInspectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'arch' | 'examples' | 'warehouse'>('arch');
  const [warehouseMode, setWarehouseMode] = useState<WarehouseFormatId>('gemini4_hydrogen');
  const [confirmReset, setConfirmReset] = useState(false);
  const [selectedDiskFile, setSelectedDiskFile] = useState<string | null>(null);
  const [diskFilePreview, setDiskFilePreview] = useState<string>('');
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [selectedTrainFile, setSelectedTrainFile] = useState<string | null>(null);
  const [trainFilePreview, setTrainFilePreview] = useState<string>('');
  const [isLoadingTrainPreview, setIsLoadingTrainPreview] = useState<boolean>(false);
  const [selectedAppStateFile, setSelectedAppStateFile] = useState<string | null>(null);
  const [appStateFilePreview, setAppStateFilePreview] = useState<string>('');
  const [isLoadingAppStatePreview, setIsLoadingAppStatePreview] = useState<boolean>(false);
  const [selectedReportFile, setSelectedReportFile] = useState<string | null>(null);
  const [reportFilePreview, setReportFilePreview] = useState<string>('');
  const [isLoadingReportPreview, setIsLoadingReportPreview] = useState<boolean>(false);

  const handleSelectDiskFile = async (relPath: string) => {
    setSelectedDiskFile(relPath);
    if (!onPreviewDiskFile) return;
    setIsLoadingPreview(true);
    try {
      const content = await onPreviewDiskFile(relPath);
      setDiskFilePreview(content);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleSelectTrainingFile = async (relPath: string) => {
    setSelectedTrainFile(relPath);
    if (!onPreviewTrainingFile) return;
    setIsLoadingTrainPreview(true);
    try {
      const content = await onPreviewTrainingFile(relPath);
      setTrainFilePreview(content);
    } finally {
      setIsLoadingTrainPreview(false);
    }
  };

  const handleSelectAppStateFile = async (relPath: string) => {
    setSelectedAppStateFile(relPath);
    if (!onPreviewAppStateFile) return;
    setIsLoadingAppStatePreview(true);
    try {
      const content = await onPreviewAppStateFile(relPath);
      setAppStateFilePreview(content);
    } finally {
      setIsLoadingAppStatePreview(false);
    }
  };

  const handleSelectReportFile = async (relPath: string) => {
    setSelectedReportFile(relPath);
    if (!onPreviewReportFile) return;
    setIsLoadingReportPreview(true);
    try {
      const content = await onPreviewReportFile(relPath);
      setReportFilePreview(content);
    } finally {
      setIsLoadingReportPreview(false);
    }
  };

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
              {/* Real Local Disk Warehouse Panel (src/warehouse next to .ts files) */}
              <div className="rounded-xl border border-emerald-500/30 bg-[#070B14] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <div>
                      <div className="font-semibold text-emerald-200">{t.warehouseDiskTitle}</div>
                      <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                        {t.warehouseDiskPathLabel}: {diskStatus?.folderPath || 'src/warehouse'} ·{' '}
                        {t.warehouseDiskStatsSummary(
                          diskStatus?.filesCount ?? 0,
                          formatBytesCompact(diskStatus?.totalDiskBytes ?? 0)
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${
                      diskStatus?.diskAvailable
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {diskStatus?.diskAvailable ? t.warehouseDiskSynced : t.warehouseDiskOffline}
                  </span>
                </div>

                {diskStatus?.diskAvailable && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {onSaveDiskWarehouse && (
                        <button
                          type="button"
                          disabled={isDiskSyncing}
                          onClick={() => onSaveDiskWarehouse(warehouseMode)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Save className="h-3 w-3" aria-hidden="true" />
                          <span>{isDiskSyncing ? '...' : t.warehouseDiskSaveNow}</span>
                        </button>
                      )}
                      {onReloadDiskWarehouse && (
                        <button
                          type="button"
                          disabled={isDiskSyncing || !diskStatus.exists}
                          onClick={onReloadDiskWarehouse}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>{t.warehouseDiskReload}</span>
                        </button>
                      )}
                      {onClearDiskWarehouse && (
                        <button
                          type="button"
                          disabled={isDiskSyncing || diskStatus.filesCount === 0}
                          onClick={() => {
                            setSelectedDiskFile(null);
                            setDiskFilePreview('');
                            onClearDiskWarehouse();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>{t.warehouseDiskClear}</span>
                        </button>
                      )}
                    </div>

                    {diskStatus.files.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 pt-1">
                        <div className="sm:col-span-5 max-h-32 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111E] p-1.5 space-y-0.5">
                          <div className="px-1.5 py-0.5 text-[10px] text-slate-400">
                            {t.warehouseDiskFilesTitle}
                          </div>
                          {diskStatus.files.map((f) => (
                            <button
                              key={f.path}
                              type="button"
                              onClick={() => handleSelectDiskFile(f.path)}
                              className={`w-full flex items-center justify-between gap-2 rounded px-1.5 py-1 text-left font-mono text-[10px] transition-colors cursor-pointer ${
                                selectedDiskFile === f.path
                                  ? 'bg-emerald-500/20 text-emerald-200'
                                  : 'text-slate-300 hover:bg-slate-800/60'
                              }`}
                              dir="ltr"
                            >
                              <span className="inline-flex items-center gap-1 truncate">
                                <FileText className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                                <span className="truncate">{f.path}</span>
                              </span>
                              <span className="shrink-0 text-slate-500 tabular-nums">
                                {formatBytesCompact(f.sizeBytes)}
                              </span>
                            </button>
                          ))}
                        </div>
                        <pre
                          dir="ltr"
                          className="sm:col-span-7 max-h-32 overflow-auto rounded-lg border border-slate-800 bg-[#0B111E] p-2 font-mono text-[10px] leading-relaxed text-slate-300"
                        >
                          {isLoadingPreview
                            ? 'Loading file...'
                            : selectedDiskFile
                              ? diskFilePreview
                              : t.warehouseDiskPreviewEmpty}
                        </pre>
                      </div>
                    )}

                    {/* Project ZIP Warehouse Folder (src/warehouse-zips) */}
                    <div className="border-t border-slate-800/90 pt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Archive className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                          <div>
                            <div className="font-semibold text-sky-200 text-[11px]">
                              {t.warehouseZipDiskTitle}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {diskStatus.zipFolderPath || 'src/warehouse-zips'} ·{' '}
                              {t.warehouseDiskStatsSummary(
                                diskStatus.zipFiles?.length ?? 0,
                                formatBytesCompact(
                                  (diskStatus.zipFiles ?? []).reduce(
                                    (sum, item) => sum + item.sizeBytes,
                                    0
                                  )
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        {onSaveZipToFolder && (
                          <button
                            type="button"
                            disabled={isDiskSyncing}
                            onClick={() => onSaveZipToFolder(warehouseMode)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Archive className="h-3 w-3" aria-hidden="true" />
                            <span>{t.warehouseZipDiskSaveBtn}</span>
                          </button>
                        )}
                      </div>

                      {!diskStatus.zipFiles || diskStatus.zipFiles.length === 0 ? (
                        <div className="rounded-lg border border-slate-800/80 bg-[#0B111E] px-2.5 py-1.5 text-[10px] text-slate-400">
                          {t.warehouseZipDiskEmpty}
                        </div>
                      ) : (
                        <div className="space-y-1 max-h-28 overflow-y-auto">
                          {diskStatus.zipFiles.map((zf) => (
                            <div
                              key={zf.path}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B111E] px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="flex items-center gap-2 font-mono text-slate-200" dir="ltr">
                                <Archive className="h-3 w-3 text-sky-400 shrink-0" />
                                <span className="truncate max-w-[210px]">{zf.path}</span>
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                  ({formatBytesCompact(zf.sizeBytes)})
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {onRestoreZipFromFolder && (
                                  <button
                                    type="button"
                                    onClick={() => onRestoreZipFromFolder(zf.path)}
                                    className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                                  >
                                    {t.warehouseZipDiskLoadBtn}
                                  </button>
                                )}
                                <a
                                  href={getZipDownloadUrl(zf.path)}
                                  download={zf.path}
                                  className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
                                >
                                  {t.warehouseZipDiskDownloadBtn}
                                </a>
                                {onDeleteZipFromFolder && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteZipFromFolder(zf.path)}
                                    aria-label={`Delete ${zf.path}`}
                                    className="rounded border border-red-500/30 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/20 cursor-pointer"
                                  >
                                    <Trash2 className="h-2.5 w-2.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Local Training Folder (src/training adjacent to .ts files) */}
                    <div className="border-t border-slate-800/90 pt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FolderOpen className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                          <div>
                            <div className="font-semibold text-amber-200 text-[11px]">
                              {t.warehouseTrainingDiskTitle}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {diskStatus.trainingFolderPath || 'src/training'} ·{' '}
                              {t.warehouseDiskStatsSummary(
                                diskStatus.trainingFiles?.length ?? 0,
                                formatBytesCompact(
                                  (diskStatus.trainingFiles ?? []).reduce(
                                    (sum, item) => sum + item.sizeBytes,
                                    0
                                  )
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {onSaveTrainingFolder && (
                            <button
                              type="button"
                              disabled={isDiskSyncing}
                              onClick={onSaveTrainingFolder}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <Save className="h-3 w-3" aria-hidden="true" />
                              <span>{t.warehouseTrainingDiskSaveBtn}</span>
                            </button>
                          )}
                          {onClearTrainingFolder && (
                            <button
                              type="button"
                              disabled={
                                isDiskSyncing ||
                                (diskStatus.trainingFiles?.length ?? 0) === 0
                              }
                              onClick={() => {
                                setSelectedTrainFile(null);
                                setTrainFilePreview('');
                                onClearTrainingFolder();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>{t.warehouseTrainingDiskClearBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {!diskStatus.trainingFiles ||
                      diskStatus.trainingFiles.length === 0 ? (
                        <div className="rounded-lg border border-slate-800/80 bg-[#0B111E] px-2.5 py-1.5 text-[10px] text-slate-400">
                          {t.warehouseTrainingDiskEmpty}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 pt-0.5">
                          <div className="sm:col-span-5 max-h-28 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111E] p-1.5 space-y-0.5">
                            {diskStatus.trainingFiles.map((f) => (
                              <button
                                key={f.path}
                                type="button"
                                onClick={() => handleSelectTrainingFile(f.path)}
                                className={`w-full flex items-center justify-between gap-2 rounded px-1.5 py-1 text-left font-mono text-[10px] transition-colors cursor-pointer ${
                                  selectedTrainFile === f.path
                                    ? 'bg-amber-500/20 text-amber-200'
                                    : 'text-slate-300 hover:bg-slate-800/60'
                                }`}
                                dir="ltr"
                              >
                                <span className="inline-flex items-center gap-1 truncate">
                                  <FileText className="h-2.5 w-2.5 shrink-0 text-amber-400/80" />
                                  <span className="truncate">{f.path}</span>
                                </span>
                                <span className="shrink-0 text-slate-500 tabular-nums">
                                  {formatBytesCompact(f.sizeBytes)}
                                </span>
                              </button>
                            ))}
                          </div>
                          <pre
                            dir="ltr"
                            className="sm:col-span-7 max-h-28 overflow-auto rounded-lg border border-slate-800 bg-[#0B111E] p-2 font-mono text-[10px] leading-relaxed text-slate-300"
                          >
                            {isLoadingTrainPreview
                              ? 'Loading training file...'
                              : selectedTrainFile
                                ? trainFilePreview
                                : t.warehouseDiskPreviewEmpty}
                          </pre>
                        </div>
                      )}
                    </div>

                    {/* App State, Chats & Logs Folder (src/app-state) */}
                    <div className="border-t border-slate-800/90 pt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <HardDrive className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                          <div>
                            <div className="font-semibold text-cyan-200 text-[11px]">
                              {t.warehouseAppStateDiskTitle}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {diskStatus.appStateFolderPath || 'src/app-state'} ·{' '}
                              {t.warehouseDiskStatsSummary(
                                diskStatus.appStateFiles?.length ?? 0,
                                formatBytesCompact(
                                  (diskStatus.appStateFiles ?? []).reduce(
                                    (sum, item) => sum + item.sizeBytes,
                                    0
                                  )
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {!diskStatus.appStateFiles || diskStatus.appStateFiles.length === 0 ? (
                        <div className="rounded-lg border border-slate-800/80 bg-[#0B111E] px-2.5 py-1.5 text-[10px] text-slate-400">
                          {t.warehouseAppStateDiskEmpty}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 pt-0.5">
                          <div className="sm:col-span-5 max-h-28 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111E] p-1.5 space-y-0.5">
                            {diskStatus.appStateFiles.map((f) => (
                              <button
                                key={f.path}
                                type="button"
                                onClick={() => handleSelectAppStateFile(f.path)}
                                className={`w-full flex items-center justify-between gap-2 rounded px-1.5 py-1 text-left font-mono text-[10px] transition-colors cursor-pointer ${
                                  selectedAppStateFile === f.path
                                    ? 'bg-cyan-500/20 text-cyan-200'
                                    : 'text-slate-300 hover:bg-slate-800/60'
                                }`}
                                dir="ltr"
                              >
                                <span className="inline-flex items-center gap-1 truncate">
                                  <FileText className="h-2.5 w-2.5 shrink-0 text-cyan-400/80" />
                                  <span className="truncate">{f.path}</span>
                                </span>
                                <span className="shrink-0 text-slate-500 tabular-nums">
                                  {formatBytesCompact(f.sizeBytes)}
                                </span>
                              </button>
                            ))}
                          </div>
                          <pre
                            dir="ltr"
                            className="sm:col-span-7 max-h-28 overflow-auto rounded-lg border border-slate-800 bg-[#0B111E] p-2 font-mono text-[10px] leading-relaxed text-slate-300"
                          >
                            {isLoadingAppStatePreview
                              ? 'Loading state file...'
                              : selectedAppStateFile
                                ? appStateFilePreview
                                : t.warehouseDiskPreviewEmpty}
                          </pre>
                        </div>
                      )}
                    </div>

                    {/* Blueprints & Reports Folder (src/reports) */}
                    <div className="border-t border-slate-800/90 pt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileText className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                          <div>
                            <div className="font-semibold text-violet-200 text-[11px]">
                              {t.warehouseReportsDiskTitle}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {diskStatus.reportsFolderPath || 'src/reports'} ·{' '}
                              {t.warehouseDiskStatsSummary(
                                diskStatus.reportsFiles?.length ?? 0,
                                formatBytesCompact(
                                  (diskStatus.reportsFiles ?? []).reduce(
                                    (sum, item) => sum + item.sizeBytes,
                                    0
                                  )
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        {onClearReportsFolder && (
                          <button
                            type="button"
                            disabled={
                              isDiskSyncing ||
                              (diskStatus.reportsFiles?.length ?? 0) === 0
                            }
                            onClick={() => {
                              setSelectedReportFile(null);
                              setReportFilePreview('');
                              onClearReportsFolder();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>{t.warehouseReportsDiskClearBtn}</span>
                          </button>
                        )}
                      </div>

                      {!diskStatus.reportsFiles || diskStatus.reportsFiles.length === 0 ? (
                        <div className="rounded-lg border border-slate-800/80 bg-[#0B111E] px-2.5 py-1.5 text-[10px] text-slate-400">
                          {t.warehouseReportsDiskEmpty}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 pt-0.5">
                          <div className="sm:col-span-5 max-h-28 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111E] p-1.5 space-y-0.5">
                            {diskStatus.reportsFiles.map((f) => (
                              <button
                                key={f.path}
                                type="button"
                                onClick={() => handleSelectReportFile(f.path)}
                                className={`w-full flex items-center justify-between gap-2 rounded px-1.5 py-1 text-left font-mono text-[10px] transition-colors cursor-pointer ${
                                  selectedReportFile === f.path
                                    ? 'bg-violet-500/20 text-violet-200'
                                    : 'text-slate-300 hover:bg-slate-800/60'
                                }`}
                                dir="ltr"
                              >
                                <span className="inline-flex items-center gap-1 truncate">
                                  <FileText className="h-2.5 w-2.5 shrink-0 text-violet-400/80" />
                                  <span className="truncate">{f.path}</span>
                                </span>
                                <span className="shrink-0 text-slate-500 tabular-nums">
                                  {formatBytesCompact(f.sizeBytes)}
                                </span>
                              </button>
                            ))}
                          </div>
                          <pre
                            dir="ltr"
                            className="sm:col-span-7 max-h-28 overflow-auto rounded-lg border border-slate-800 bg-[#0B111E] p-2 font-mono text-[10px] leading-relaxed text-slate-300"
                          >
                            {isLoadingReportPreview
                              ? 'Loading report file...'
                              : selectedReportFile
                                ? reportFilePreview
                                : t.warehouseDiskPreviewEmpty}
                          </pre>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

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
});

