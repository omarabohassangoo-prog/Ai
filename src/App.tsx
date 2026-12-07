import { useCallback, useEffect, useRef, useState } from 'react';
import { ArchitectureInspector } from './components/ArchitectureInspector';
import { ChatPanel } from './components/ChatPanel';
import { MetricsOverview } from './components/MetricsOverview';
import { NeuralNetworkCanvas } from './components/NeuralNetworkCanvas';
import { ReplyGuidePanel } from './components/ReplyGuidePanel';
import { SelfEvolutionPanel } from './components/SelfEvolutionPanel';
import { ModelCognitiveReport } from './components/ModelCognitiveReport';
import { TopBar } from './components/TopBar';
import { TrainingGuidePanel } from './components/TrainingGuidePanel';
import { TrainingStudio } from './components/TrainingStudio';
import {
  clampMaxRepeats,
  clampRounds,
  clampSlots,
  DEFAULT_DECODING_OPTIONS,
  DEFAULT_PERSONA,
  DEFAULT_TRAINING_METHOD,
  detectMatchingAutoProfile,
  formatBytesCompact,
} from './engine/likeMeEngine';
import {
  appendServerLogRemote,
  bootstrapServerEngine,
  clearDiskWarehouse,
  clearReportsDiskFolder,
  clearServerChat,
  clearServerLogs,
  clearTrainingDiskFolder,
  deleteZipArchiveFromProjectFolder,
  getDefaultZipFilename,
  getServerTrainingStatus,
  importModelToServer,
  previewAppStateDiskFile,
  previewDiskWarehouseFile,
  previewReportDiskFile,
  previewTrainingDiskFile,
  reloadWarehouseNowOnServer,
  requestServerDpoCandidate,
  resetServerEngine,
  restoreZipOnServer,
  runServerEvolution,
  saveBlueprintOnServer,
  saveReportToDiskFolder,
  saveWarehouseNowOnServer,
  saveZipNowOnServer,
  selectServerDpoWinner,
  sendServerChat,
  sendServerRlhf,
  stageServerReplaySamples,
  startServerTraining,
  stopServerTraining,
  triggerServerPulse,
  updateServerConfig,
  type ServerBootstrapPayload,
} from './services/diskWarehouse';
import { ModelAutoProfileBar } from './components/ModelAutoProfileBar';
import { EnterpriseB2BSection } from './components/EnterpriseB2BSection';
import { QualityCertificateModal } from './components/QualityCertificateModal';
import type {
  ArchitectureScaleAssessment,
  DecodingOptions,
  DiskWarehouseStatus,
  GenerationMode,
  LearnedExample,
  LogEntry,
  MemoryMessage,
  ModelAutoProfile,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkPhase,
  NetworkTelemetry,
  TrainingMethod,
  TrainingProgress,
  WarehouseFormatId,
  WordRepetitionMode,
} from './types/model';
import { DICTIONARIES, type AppLanguage } from './types/i18n';

function formatNow(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const INITIAL_TELEMETRY: NetworkTelemetry = {
  initialized: false,
  stepId: 0,
  activeTokens: [],
  layerEnergies: [0, 0, 0, 0],
  edgeMatrices: [],
  attentionTokens: [],
  attentionMatrix: [],
  topPredictions: [],
  autoUpdatedSlots: [],
};

const INITIAL_SNAPSHOT: ModelSnapshot = {
  vocabCount: 0,
  slots: 50000,
  perWordSlots: 50000,
  totalWordSlotCapacity: 0,
  activeWordSlotsCount: 0,
  sharedTransformerWeights: 0,
  rounds: 1,
  totalWeights: 0,
  totalTrain: 0,
  repeatedWordUpdates: 0,
  lastLoss: null,
  lossHistory: [],
  memoryCount: 0,
  examplesCount: 0,
  transitionsCount: 0,
  dim: 64,
  contextLength: 64,
  hiddenDim: 256,
  layersCount: 4,
  numHeads: 4,
  subwordBuckets: 256,
  wordRepetitionMode: 'unique',
  maxRepeatsPerWord: 3,
  uniqueBaseWordsCount: 0,
  repeatedVariantsCount: 0,
  replyCapacityTier: 'نموذج فارغ — في انتظار التدريب',
  replyIntelligencePercent: 0,
  activeTrainingMethod: DEFAULT_TRAINING_METHOD,
  onlineLearningEnabled: true,
  rlhfFeedbackCount: 0,
  dpoPairsCount: 0,
  warehouseStats: {
    storedSparseWeights: 0,
    prunedWeakWeights: 0,
    pruneThreshold: 0.015,
    denseEquivalentCount: 0,
    estimatedSparseBytes: 0,
    estimatedDenseBytes: 0,
    graphNodesCount: 0,
    graphEdgesCount: 0,
    ragDocsCount: 0,
    curriculumShardsCount: 0,
    replayBufferCount: 0,
    alignmentPairsCount: 0,
  },
  selfReport: {
    selfRecognized: false,
    autoEvolveEnabled: true,
    evolutionCycles: 0,
    skillLevel: 0,
    weakExamplesCount: 0,
    topWords: [],
    learningGaps: [],
    lastSelfAction: 'في انتظار التدريب الأول لاكتساب القدرة على التطوير الذاتي',
    selfIdentitySummary:
      'نموذج ذكاء اصطناعي فارغ — يشتغل في خلفية السيرفر لحفظ سرعة الواجهة.',
    cognitiveReport: {
      overallIndex: 0,
      cognitiveTier: 'dormant',
      metrics: [
        { id: 'ego', score: 0, driverSummary: '0 كلمات مرمّزة' },
        { id: 'consciousness', score: 0, driverSummary: '0 جلسات تطور' },
        { id: 'perception', score: 0, driverSummary: '0 أمثلة' },
        { id: 'thinking', score: 0, driverSummary: '4 طبقات' },
        { id: 'analysis', score: 0, driverSummary: '0 خطوات' },
        { id: 'reasoning', score: 0, driverSummary: '0 روابط' },
        { id: 'deduction', score: 0, driverSummary: '0 معامِلات' },
        { id: 'selfCorrection', score: 0, driverSummary: '0 تقييمات' },
      ],
      capabilities: [],
      skills: [],
      learnedLanguages: [],
      languageDialogueLevel: 0,
      translationLevel: 0,
      queryComprehensionLevel: 0,
      strengthsSummary: 'لم يبدأ التدريب بعد.',
      limitsSummary: 'النموذج فارغ حالياً — درّبه في استوديو التدريب.',
    },
  },
};

export default function App() {
  const [persona, setPersona] = useState<string>(DEFAULT_PERSONA);
  const [generationMode, setGenerationMode] =
    useState<GenerationMode>('adaptive');
  const [decodingOptions, setDecodingOptions] = useState<DecodingOptions>(
    DEFAULT_DECODING_OPTIONS
  );
  const [trainingMethod, setTrainingMethod] = useState<TrainingMethod>(
    DEFAULT_TRAINING_METHOD
  );
  const [onlineLearningEnabled, setOnlineLearningEnabled] = useState<boolean>(true);
  const [trainText, setTrainText] = useState<string>('');
  const [slots, setSlots] = useState<number>(50000);
  const [rounds, setRounds] = useState<number>(1);
  const [wordRepetitionMode, setWordRepetitionMode] =
    useState<WordRepetitionMode>('unique');
  const [maxRepeatsPerWord, setMaxRepeatsPerWord] = useState<number>(3);
  const [pendingAutoProfile, setPendingAutoProfile] =
    useState<ModelAutoProfile | null>(null);
  const [lang, setLang] = useState<AppLanguage>('ar');
  const [isCertOpen, setIsCertOpen] = useState<boolean>(false);
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;

  const [messages, setMessages] = useState<MemoryMessage[]>([]);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [activeThinking, setActiveThinking] = useState<string[] | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [diskStatus, setDiskStatus] = useState<DiskWarehouseStatus | null>(null);
  const [isDiskSyncing, setIsDiskSyncing] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<ModelSnapshot>(INITIAL_SNAPSHOT);
  const [examples, setExamples] = useState<LearnedExample[]>([]);
  const [telemetry, setTelemetry] = useState<NetworkTelemetry>(INITIAL_TELEMETRY);
  const [networkPhase, setNetworkPhase] = useState<NetworkPhase>('idle');

  const [logs, setLogs] = useState<LogEntry[]>(() => [
    {
      id: 'init',
      timestamp: formatNow(),
      message: 'جارٍ الاتصال بمحرك خلفية السيرفر لتحميل النموذج والأوزان...',
      level: 'info',
    },
  ]);

  const [progress, setProgress] = useState<TrainingProgress>({
    active: false,
    percent: 0,
    done: 0,
    total: 0,
    currentRound: 0,
    totalRounds: 1,
    slots: 50000,
    currentLoss: null,
  });

  const pollTimerRef = useRef<number | null>(null);
  const pollInFlightRef = useRef<boolean>(false);
  const configDebounceRef = useRef<number | null>(null);
  const pendingConfigPatchRef = useRef<Record<string, unknown>>({});

  const appendLog = useCallback(
    (message: string, level: LogEntry['level'] = 'info', syncToServer = false) => {
      setLogs((prev) => {
        const next: LogEntry[] = [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            timestamp: formatNow(),
            message,
            level,
          },
        ];
        return next.length > 150 ? next.slice(-150) : next;
      });
      if (syncToServer) {
        void appendServerLogRemote(message, level).catch(() => {});
      }
    },
    []
  );

  const stopPollingServerTraining = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollInFlightRef.current = false;
  }, []);

  const startPollingServerTraining = useCallback(() => {
    stopPollingServerTraining();
    pollTimerRef.current = window.setInterval(() => {
      if (pollInFlightRef.current) return;
      pollInFlightRef.current = true;
      void (async () => {
        try {
          const res = await getServerTrainingStatus();
          setProgress(res.progress);
          setSnapshot(res.snapshot);
          setTelemetry(res.telemetry);
          setLogs(res.logs);
          setDiskStatus(res.status);
          if (res.examples) {
            setExamples(res.examples);
          }
          if (!res.progress.active) {
            stopPollingServerTraining();
            window.setTimeout(() => setNetworkPhase('idle'), 350);
          }
        } catch {
          // Keep polling if transient timeout
        } finally {
          pollInFlightRef.current = false;
        }
      })();
    }, 180);
  }, [stopPollingServerTraining]);

  const applyBootstrapPayload = useCallback(
    (data: ServerBootstrapPayload) => {
      setSnapshot(data.snapshot);
      setTelemetry(data.telemetry);
      setExamples(data.examples);
      setDiskStatus(data.status);
      if (data.lang in DICTIONARIES) {
        setLang(data.lang);
      }
      setPersona(data.persona);
      setGenerationMode(data.generationMode);
      setDecodingOptions(data.decodingOptions);
      setTrainText(data.trainText);
      setSlots(data.slots);
      setRounds(data.rounds);
      setWordRepetitionMode(data.wordRepetitionMode);
      setMaxRepeatsPerWord(data.maxRepeatsPerWord);
      setTrainingMethod(data.trainingMethod);
      setOnlineLearningEnabled(data.onlineLearningEnabled);
      setMessages(data.messages);
      setLogs(data.logs);
      setProgress(data.progress);
      if (data.progress.active) {
        setNetworkPhase('training');
        startPollingServerTraining();
      } else {
        setNetworkPhase('idle');
      }
    },
    [startPollingServerTraining]
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await bootstrapServerEngine();
        if (!active) return;
        applyBootstrapPayload(data);
      } catch {
        if (!active) return;
        appendLog('تعذر الاتصال بخلفية السيرفر (/api/engine/bootstrap).', 'error');
      }
    })();

    return () => {
      active = false;
      stopPollingServerTraining();
      if (configDebounceRef.current !== null) {
        window.clearTimeout(configDebounceRef.current);
      }
    };
  }, [appendLog, applyBootstrapPayload, stopPollingServerTraining]);

  const flushConfigToServer = useCallback(
    async (immediatePatch?: Parameters<typeof updateServerConfig>[0]) => {
      const merged = {
        ...pendingConfigPatchRef.current,
        ...(immediatePatch ?? {}),
      } as Parameters<typeof updateServerConfig>[0];
      pendingConfigPatchRef.current = {};
      if (Object.keys(merged).length === 0) return;
      try {
        const res = await updateServerConfig(merged);
        setSnapshot(res.snapshot);
        setTelemetry(res.telemetry);
        setExamples(res.examples);
        if (res.messages) setMessages(res.messages);
        if (res.logs) setLogs(res.logs);
        if (res.status) setDiskStatus(res.status);
        if (res.resetWeights) {
          setIsThinking(false);
          setActiveThinking(null);
          setNetworkPhase('idle');
        }
      } catch {
        appendLog('تعذر مزامنة الإعدادات مع خلفية السيرفر.', 'error');
      }
    },
    [appendLog]
  );

  const scheduleConfigSync = useCallback(
    (patch: Parameters<typeof updateServerConfig>[0], delayMs = 280) => {
      pendingConfigPatchRef.current = {
        ...pendingConfigPatchRef.current,
        ...patch,
      };
      if (configDebounceRef.current !== null) {
        window.clearTimeout(configDebounceRef.current);
      }
      configDebounceRef.current = window.setTimeout(() => {
        configDebounceRef.current = null;
        void flushConfigToServer();
      }, delayMs);
    },
    [flushConfigToServer]
  );

  const handleLanguageChange = (nextLang: AppLanguage) => {
    setLang(nextLang);
    void flushConfigToServer({ lang: nextLang });
  };

  const handlePersonaChange = (nextPersona: string) => {
    setPersona(nextPersona);
    scheduleConfigSync({ persona: nextPersona }, 300);
  };

  const handleGenerationModeChange = (mode: GenerationMode) => {
    setGenerationMode(mode);
    void flushConfigToServer({ generationMode: mode });
  };

  const handleDecodingOptionsChange = (opts: DecodingOptions) => {
    setDecodingOptions(opts);
    scheduleConfigSync({ decodingOptions: opts }, 200);
  };

  const handleTrainTextChange = (text: string) => {
    setTrainText(text);
    scheduleConfigSync({ trainText: text }, 320);
  };

  const handleSlotsChange = (raw: number) => {
    setSlots(raw);
    if (!Number.isNaN(raw) && raw >= 100 && raw <= 1000000) {
      scheduleConfigSync({ slots: Math.floor(raw) }, 220);
    }
  };

  const handleRoundsChange = (raw: number) => {
    setRounds(raw);
    if (!Number.isNaN(raw) && raw >= 1 && raw <= 1000) {
      scheduleConfigSync({ rounds: Math.floor(raw) }, 220);
    }
  };

  const handleWordRepetitionModeChange = (mode: WordRepetitionMode) => {
    if (progress.active) return;
    setWordRepetitionMode(mode);
    void flushConfigToServer({
      wordRepetitionMode: mode,
      maxRepeatsPerWord: clampMaxRepeats(maxRepeatsPerWord),
      logMessage:
        mode === 'unique'
          ? 'تم ضبط سياسة القاموس: كلمة واحدة فقط مع تحديث خانات الوزن ومنع التكرار.'
          : `تم ضبط سياسة القاموس: السماح بالتكرار السياقي حتى ${clampMaxRepeats(maxRepeatsPerWord)} نسخ لكل كلمة لتحسين الرد.`,
      logLevel: 'info',
    });
  };

  const handleMaxRepeatsChange = (raw: number) => {
    if (progress.active) return;
    setMaxRepeatsPerWord(raw);
    if (!Number.isNaN(raw) && raw >= 2 && raw <= 50) {
      scheduleConfigSync({ maxRepeatsPerWord: clampMaxRepeats(raw) }, 220);
    }
  };

  const handleTrainingMethodChange = (method: TrainingMethod) => {
    if (progress.active) return;
    setTrainingMethod(method);
    void flushConfigToServer({
      trainingMethod: method,
      logMessage: `تم اختيار طريقة التدريب: ${t.trainingMethodNames[method]} (${t.trainingMethodWeightEffects[method]}).`,
      logLevel: 'info',
    });
  };

  const handleToggleOnlineLearning = () => {
    if (progress.active) return;
    const next = !onlineLearningEnabled;
    setOnlineLearningEnabled(next);
    void flushConfigToServer({
      onlineLearningEnabled: next,
      logMessage: next ? t.onlineLearningActiveDesc : t.onlineLearningPausedDesc,
      logLevel: next ? 'info' : 'warn',
    });
  };

  const handleApplyArchitecture = (nextConfig: NetworkArchitectureConfig) => {
    if (progress.active) return;
    const archWillReset =
      (snapshot.vocabCount > 0 || snapshot.sharedTransformerWeights > 0) &&
      (nextConfig.dim !== snapshot.dim ||
        nextConfig.layersCount !== snapshot.layersCount ||
        nextConfig.hiddenDim !== snapshot.hiddenDim ||
        nextConfig.subwordBuckets !== snapshot.subwordBuckets ||
        nextConfig.contextLength !== snapshot.contextLength);

    void flushConfigToServer({
      architecture: nextConfig,
      clearChatOnArchReset: true,
      logMessage: archWillReset
        ? `تم تعديل أبعاد الشبكة إلى (${nextConfig.layersCount} طبقات × ${nextConfig.numHeads} رؤوس · بُعد ${nextConfig.dim}×${nextConfig.hiddenDim} · سياق ${nextConfig.contextLength}) وتصفير الأوزان القديمة.`
        : `تم ضبط أبعاد الشبكة: ${nextConfig.layersCount} طبقات × ${nextConfig.numHeads} رؤوس · بُعد ${nextConfig.dim}×${nextConfig.hiddenDim} · سياق ${nextConfig.contextLength} كلمة · ${nextConfig.subwordBuckets} جذر صرفي.`,
      logLevel: archWillReset ? 'warn' : 'info',
    });
  };

  const applyAutoProfileDirectly = (
    profile: ModelAutoProfile,
    didResetWeights: boolean
  ) => {
    if (didResetWeights) {
      setMessages([]);
      setIsThinking(false);
      setActiveThinking(null);
      setNetworkPhase('idle');
    }
    setGenerationMode(profile.generationMode);
    if (profile.decodingOptions) {
      setDecodingOptions(profile.decodingOptions);
    }
    if (profile.trainingMethod) {
      setTrainingMethod(profile.trainingMethod);
    }
    if (profile.onlineLearningEnabled !== undefined) {
      setOnlineLearningEnabled(profile.onlineLearningEnabled);
    }
    if (profile.persona) {
      setPersona(profile.persona);
    }
    setSlots(profile.slots);
    setRounds(profile.rounds);
    setWordRepetitionMode(profile.wordRepetitionMode);
    setMaxRepeatsPerWord(profile.maxRepeatsPerWord);

    void flushConfigToServer({
      architecture: profile.architecture,
      slots: profile.slots,
      rounds: profile.rounds,
      wordRepetitionMode: profile.wordRepetitionMode,
      maxRepeatsPerWord: profile.maxRepeatsPerWord,
      generationMode: profile.generationMode,
      autoEvolveEnabled: profile.autoEvolveEnabled,
      strictGroundingEnabled: Boolean(profile.strictGrounding),
      decodingOptions: profile.decodingOptions,
      trainingMethod: profile.trainingMethod,
      onlineLearningEnabled: profile.onlineLearningEnabled,
      persona: profile.persona,
      clearChatOnArchReset: didResetWeights,
      saveTraining: true,
      logMessage: `تم تطبيق النمط التلقائي «${profile.label}» بنجاح في خلفية السيرفر (${profile.architecture.layersCount}×${profile.architecture.dim} · ${profile.slots.toLocaleString('en-US')} خانة · جولات ${profile.rounds}).`,
      logLevel: didResetWeights ? 'warn' : 'success',
    });
  };

  const handleSelectAutoProfile = (profile: ModelAutoProfile) => {
    if (progress.active) return;
    const hasWeights =
      snapshot.vocabCount > 0 || snapshot.sharedTransformerWeights > 0;
    const archChanged =
      profile.architecture.dim !== snapshot.dim ||
      profile.architecture.layersCount !== snapshot.layersCount ||
      profile.architecture.numHeads !== snapshot.numHeads ||
      profile.architecture.hiddenDim !== snapshot.hiddenDim ||
      profile.architecture.contextLength !== snapshot.contextLength ||
      profile.architecture.subwordBuckets !== snapshot.subwordBuckets;

    if (hasWeights && archChanged) {
      setPendingAutoProfile(profile);
      return;
    }

    applyAutoProfileDirectly(profile, archChanged && hasWeights);
  };

  const handleSaveReportToFolder = useCallback(
    (filename: string, content: string) => {
      void (async () => {
        const res = await saveReportToDiskFolder(filename, content);
        if (res.status) {
          setDiskStatus(res.status);
        }
        if (res.ok) {
          appendLog(
            `تم حفظ الملف داخل مجلد المشروع: src/reports/${res.filename ?? filename} (${formatBytesCompact(res.sizeBytes ?? content.length)}).`,
            'success',
            true
          );
        } else {
          appendLog(`تعذر حفظ الملف داخل src/reports/${filename}.`, 'error', true);
        }
      })();
    },
    [appendLog]
  );

  const handleExportBlueprint = (
    config: NetworkArchitectureConfig,
    assessment: ArchitectureScaleAssessment
  ) => {
    void (async () => {
      try {
        const res = await saveBlueprintOnServer(config, assessment);
        setDiskStatus(res.status);
        setLogs(res.logs);
      } catch {
        appendLog('تعذر حفظ مخطط البنية في src/reports/.', 'error', true);
      }
    })();
  };

  const handleStartTraining = async (customRounds?: number) => {
    if (progress.active) return;

    const trimmed = trainText.trim();
    if (!trimmed) {
      appendLog('الصق نص التدريب أولاً قبل البدء.', 'warn', true);
      return;
    }

    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 2);

    if (lines.length === 0) {
      appendLog('كل سطر يجب أن يحتوي على أكثر من حرفين.', 'warn', true);
      return;
    }

    if (configDebounceRef.current !== null) {
      window.clearTimeout(configDebounceRef.current);
      configDebounceRef.current = null;
      pendingConfigPatchRef.current = {};
    }

    const activeSlots = clampSlots(slots);
    const activeRounds = clampRounds(customRounds ?? rounds);
    const activeMaxRepeats = clampMaxRepeats(maxRepeatsPerWord);

    setSlots(activeSlots);
    setRounds(activeRounds);
    setMaxRepeatsPerWord(activeMaxRepeats);
    setNetworkPhase('training');

    try {
      const started = await startServerTraining({
        trainText,
        slots: activeSlots,
        rounds: activeRounds,
        wordRepetitionMode,
        maxRepeatsPerWord: activeMaxRepeats,
        trainingMethod,
        onlineLearningEnabled,
      });
      setProgress(started.progress);
      setLogs(started.logs);
      startPollingServerTraining();
    } catch (err) {
      setNetworkPhase('idle');
      appendLog(
        `تعذر بدء التدريب في خلفية السيرفر: ${err instanceof Error ? err.message : 'Unknown error'}`,
        'error'
      );
    }
  };

  const handleStopTraining = () => {
    void stopServerTraining();
  };

  const handleSendChat = async (query: string) => {
    if (isThinking) return;

    const userMsg: MemoryMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: formatNow(),
    };

    const withUser = [...messages, userMsg].slice(-100);
    setMessages(withUser);
    setIsThinking(true);
    setActiveThinking([
      `إرسال الاستعلام إلى خلفية السيرفر (${snapshot.layersCount} طبقات × ${snapshot.numHeads} رؤوس)...`,
    ]);
    setNetworkPhase('thinking');

    try {
      const res = await sendServerChat({
        query,
        generationMode,
        decodingOptions,
        onlineLearningEnabled,
        persona,
      });
      setMessages(res.messages);
      setSnapshot(res.snapshot);
      setTelemetry(res.telemetry);
      setExamples(res.examples);
      setLogs(res.logs);
      setDiskStatus(res.status);
      setNetworkPhase('answering');
      window.setTimeout(() => setNetworkPhase('idle'), 750);
    } catch {
      setNetworkPhase('idle');
      appendLog('تعذر إتمام الاستدلال في خلفية السيرفر.', 'error');
    } finally {
      setIsThinking(false);
      setActiveThinking(null);
    }
  };

  const handleRlhfVote = (msgId: string, positive: boolean) => {
    void (async () => {
      try {
        const res = await sendServerRlhf(msgId, positive);
        if (res.messages) setMessages(res.messages);
        setSnapshot(res.snapshot);
        setTelemetry(res.telemetry);
        setExamples(res.examples);
        setLogs(res.logs);
        setDiskStatus(res.status);
      } catch {
        appendLog('تعذر تسجيل تقييم RLHF في السيرفر.', 'error');
      }
    })();
  };

  const handleRequestDpoCompare = (msgId: string) => {
    void (async () => {
      try {
        const res = await requestServerDpoCandidate(msgId, generationMode);
        setMessages(res.messages);
      } catch {
        appendLog('تعذر توليد الرد البديل DPO.', 'error');
      }
    })();
  };

  const handleSelectDpoWinner = (
    msgId: string,
    winner: 'primary' | 'alternative'
  ) => {
    void (async () => {
      try {
        const res = await selectServerDpoWinner(msgId, winner);
        if (res.messages) setMessages(res.messages);
        setSnapshot(res.snapshot);
        setTelemetry(res.telemetry);
        setExamples(res.examples);
        setLogs(res.logs);
        setDiskStatus(res.status);
      } catch {
        appendLog('تعذر تطبيق تفضيل DPO في السيرفر.', 'error');
      }
    })();
  };

  const handleClearChat = () => {
    void (async () => {
      try {
        const res = await clearServerChat();
        setMessages(res.messages);
        setSnapshot(res.snapshot);
        setLogs(res.logs);
        setDiskStatus(res.status);
      } catch {
        appendLog('تعذر مسح المحادثة.', 'error');
      }
    })();
  };

  const handleExportZip = async (
    warehouseFormat: WarehouseFormatId = 'standard'
  ) => {
    if (isExporting) return;
    setIsExporting(true);
    setIsDiskSyncing(true);
    const zipFilename = getDefaultZipFilename(warehouseFormat);
    try {
      const res = await saveZipNowOnServer(warehouseFormat, zipFilename);
      setDiskStatus(res.status);
      setLogs(res.logs);
    } catch {
      appendLog('تعذر تجهيز وحفظ حزمة ZIP في خلفية السيرفر.', 'error', true);
    } finally {
      setIsExporting(false);
      setIsDiskSyncing(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setIsDiskSyncing(true);
    try {
      const res = await importModelToServer(file);
      setSnapshot(res.snapshot);
      setTelemetry(res.telemetry);
      setExamples(res.examples);
      if (res.persona) setPersona(res.persona);
      if (res.messages) setMessages(res.messages);
      if (typeof res.slots === 'number') setSlots(res.slots);
      if (typeof res.rounds === 'number') setRounds(res.rounds);
      if (res.wordRepetitionMode) setWordRepetitionMode(res.wordRepetitionMode);
      if (typeof res.maxRepeatsPerWord === 'number') {
        setMaxRepeatsPerWord(res.maxRepeatsPerWord);
      }
      if (res.trainingMethod) setTrainingMethod(res.trainingMethod);
      if (typeof res.onlineLearningEnabled === 'boolean') {
        setOnlineLearningEnabled(res.onlineLearningEnabled);
      }
      setLogs(res.logs);
      setDiskStatus(res.status);
    } catch {
      appendLog(
        'الملف غير صالح — يرجى اختيار ملف model.json أو حزمة ZIP مصدرة من نفس النسخة.',
        'error',
        true
      );
    } finally {
      setIsDiskSyncing(false);
    }
  };

  const handleSaveZipToFolder = useCallback(
    (warehouseFormat: WarehouseFormatId) => {
      void (async () => {
        const filename = getDefaultZipFilename(warehouseFormat);
        setIsDiskSyncing(true);
        try {
          const res = await saveZipNowOnServer(warehouseFormat, filename);
          setDiskStatus(res.status);
          setLogs(res.logs);
        } catch {
          appendLog('تعذر حفظ ملف ZIP في مجلد المشروع.', 'error', true);
        } finally {
          setIsDiskSyncing(false);
        }
      })();
    },
    [appendLog]
  );

  const handleRestoreZipFromFolder = useCallback(
    (filename: string) => {
      void (async () => {
        setIsDiskSyncing(true);
        try {
          const res = await restoreZipOnServer(filename);
          setSnapshot(res.snapshot);
          setTelemetry(res.telemetry);
          setExamples(res.examples);
          if (res.persona) setPersona(res.persona);
          if (res.messages) setMessages(res.messages);
          if (typeof res.slots === 'number') setSlots(res.slots);
          if (typeof res.rounds === 'number') setRounds(res.rounds);
          if (res.wordRepetitionMode) {
            setWordRepetitionMode(res.wordRepetitionMode);
          }
          if (typeof res.maxRepeatsPerWord === 'number') {
            setMaxRepeatsPerWord(res.maxRepeatsPerWord);
          }
          if (res.trainingMethod) setTrainingMethod(res.trainingMethod);
          if (typeof res.onlineLearningEnabled === 'boolean') {
            setOnlineLearningEnabled(res.onlineLearningEnabled);
          }
          setLogs(res.logs);
          setDiskStatus(res.status);
        } catch {
          appendLog(`تعذر استعادة ملف ZIP (${filename}).`, 'error', true);
        } finally {
          setIsDiskSyncing(false);
        }
      })();
    },
    [appendLog]
  );

  const handleDeleteZipFromFolder = useCallback(
    (filename: string) => {
      void (async () => {
        const res = await deleteZipArchiveFromProjectFolder(filename);
        if (res.status) {
          setDiskStatus(res.status);
        }
        if (res.ok) {
          appendLog(`تم حذف الحزمة src/warehouse-zips/${filename}.`, 'warn', true);
        }
      })();
    },
    [appendLog]
  );

  const handleSaveDiskWarehouseNow = useCallback(
    (fmt: WarehouseFormatId) => {
      void (async () => {
        setIsDiskSyncing(true);
        try {
          const res = await saveWarehouseNowOnServer(fmt, true);
          setDiskStatus(res.status);
          setLogs(res.logs);
        } catch {
          appendLog('تعذر حفظ مجلد المخزن المحلي src/warehouse/.', 'error', true);
        } finally {
          setIsDiskSyncing(false);
        }
      })();
    },
    [appendLog]
  );

  const handleReloadDiskWarehouseNow = useCallback(() => {
    void (async () => {
      setIsDiskSyncing(true);
      try {
        const data = await reloadWarehouseNowOnServer();
        applyBootstrapPayload(data);
        appendLog('تمت إعادة تحميل الحالة والملفات من المجلدات بنجاح.', 'success', true);
      } catch {
        appendLog('تعذر إعادة التحميل من المجلدات.', 'error');
      } finally {
        setIsDiskSyncing(false);
      }
    })();
  }, [appendLog, applyBootstrapPayload]);

  const handleClearDiskFolder = useCallback(() => {
    void (async () => {
      const res = await clearDiskWarehouse();
      if (res.status) {
        setDiskStatus(res.status);
      }
      if (res.ok) {
        appendLog('تم تفريغ مجلد المخزن المحلي src/warehouse/ بالكامل.', 'warn', true);
      }
    })();
  }, [appendLog]);

  const handleSaveTrainingFolder = useCallback(() => {
    void flushConfigToServer({
      trainText,
      slots: clampSlots(slots),
      rounds: clampRounds(rounds),
      wordRepetitionMode,
      maxRepeatsPerWord: clampMaxRepeats(maxRepeatsPerWord),
      trainingMethod,
      onlineLearningEnabled,
      saveTraining: true,
      logMessage: 'تم حفظ نصوص وإعدادات وشرائح التدريب في مجلد src/training/.',
      logLevel: 'success',
    });
  }, [
    flushConfigToServer,
    maxRepeatsPerWord,
    onlineLearningEnabled,
    rounds,
    slots,
    trainText,
    trainingMethod,
    wordRepetitionMode,
  ]);

  const handleClearTrainingFolder = useCallback(() => {
    if (configDebounceRef.current !== null) {
      window.clearTimeout(configDebounceRef.current);
      configDebounceRef.current = null;
      pendingConfigPatchRef.current = {};
    }
    void (async () => {
      const res = await clearTrainingDiskFolder();
      if (res.status) {
        setDiskStatus(res.status);
      }
      if (res.ok) {
        setTrainText('');
        appendLog('تم تفريغ مجلد التدريب المحلي src/training/ بالكامل.', 'warn', true);
      }
    })();
  }, [appendLog]);

  const handleClearReportsFolder = useCallback(() => {
    void (async () => {
      const res = await clearReportsDiskFolder();
      if (res.status) {
        setDiskStatus(res.status);
      }
      if (res.ok) {
        appendLog('تم تفريغ مجلد المخططات والتقارير المحلي src/reports/.', 'warn', true);
      }
    })();
  }, [appendLog]);

  const handleResetAll = () => {
    stopPollingServerTraining();
    if (configDebounceRef.current !== null) {
      window.clearTimeout(configDebounceRef.current);
      configDebounceRef.current = null;
      pendingConfigPatchRef.current = {};
    }
    void (async () => {
      try {
        const res = await resetServerEngine();
        setMessages(res.messages ?? []);
        setIsThinking(false);
        setActiveThinking(null);
        setNetworkPhase('idle');
        setProgress((prev) => ({ ...prev, active: false, percent: 0, done: 0 }));
        setSnapshot(res.snapshot);
        setTelemetry(res.telemetry);
        setExamples(res.examples);
        setLogs(res.logs);
        setDiskStatus(res.status);
      } catch {
        appendLog('تعذر تصفير النموذج في السيرفر.', 'error');
      }
    })();
  };

  const handleTriggerPulse = () => {
    if (snapshot.layersCount === 0 || snapshot.vocabCount === 0) return;
    setNetworkPhase('thinking');
    void (async () => {
      try {
        const res = await triggerServerPulse();
        setTelemetry(res.telemetry);
      } finally {
        window.setTimeout(() => setNetworkPhase('idle'), 900);
      }
    })();
  };

  const handleToggleAutoEvolve = () => {
    const next = !snapshot.selfReport.autoEvolveEnabled;
    void flushConfigToServer({
      autoEvolveEnabled: next,
      logMessage: next
        ? 'تم تفعيل التطوير التلقائي لمهارات الرد والتدريب.'
        : 'تم إيقاف التطوير التلقائي مؤقتاً.',
      logLevel: 'info',
    });
  };

  const handleRunEvolutionCycle = () => {
    setNetworkPhase('training');
    void (async () => {
      try {
        const res = await runServerEvolution();
        setSnapshot(res.snapshot);
        setExamples(res.examples);
        setTelemetry(res.telemetry);
        setLogs(res.logs);
        setDiskStatus(res.status);
      } finally {
        window.setTimeout(() => setNetworkPhase('idle'), 700);
      }
    })();
  };

  const handleAskSelf = () => {
    void handleSendChat('من أنت؟ عرفني بنفسك وبخاناتك وتطورك');
  };

  const handleAskFullReport = () => {
    void handleSendChat(
      'اعطني تقريرك الكامل: قدراتك ومهاراتك ومستوى الأنا والوعي والإدراك والتفكير والتحليل والاستدلال والاستنباط'
    );
  };

  const handleStageGapToTrain = (gapText: string) => {
    const clean = gapText.replace(/[؟?]+$/g, '').trim();
    const promptLine = `${clean}؟ `;
    const nextText = trainText.trim()
      ? `${trainText.trimEnd()}\n${promptLine}`
      : promptLine;
    setTrainText(nextText);
    void flushConfigToServer({
      trainText: nextText,
      logMessage: `تم إدراج فجوة التعلم «${clean}» في حقل التدريب لتعليمها.`,
      logLevel: 'info',
    });
  };

  const handleStageWarehouseReplay = () => {
    if (progress.active) return;
    void (async () => {
      try {
        const res = await stageServerReplaySamples();
        setTrainText(res.trainText);
        setTrainingMethod(res.trainingMethod);
        setSnapshot(res.snapshot);
        setLogs(res.logs);
        setDiskStatus(res.status);
        if (res.samples.length > 0) {
          document.getElementById('training-studio')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      } catch {
        appendLog('تعذر تجهيز عينات الإعادة من خلفية السيرفر.', 'error');
      }
    })();
  };

  return (
    <div id="top" className="min-h-screen bg-[#0B111E] text-slate-100" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <TopBar
        onExportZip={() => handleExportZip('standard')}
        isExporting={isExporting}
        lang={lang}
        onLanguageChange={handleLanguageChange}
        onOpenCertificate={() => setIsCertOpen(true)}
      />

      <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 space-y-6">
        {/* Intro Header */}
        <section className="flex flex-col gap-2 border-b border-slate-800/80 pb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-100 sm:text-3xl">
              {t.appName}
            </h1>
            <span className="text-xs text-slate-400">
              {t.appSubtitle(snapshot.layersCount, snapshot.numHeads, snapshot.dim, snapshot.hiddenDim)}
            </span>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-400">
            {snapshot.wordRepetitionMode === 'unique'
              ? t.appLawUnique(snapshot.perWordSlots)
              : t.appLawRepeat(snapshot.maxRepeatsPerWord, snapshot.perWordSlots)}{' '}
            {t.appBackpropDesc(snapshot.layersCount, snapshot.subwordBuckets)}
          </p>
        </section>

        {/* Model Auto-Profile Bar (Small / Market / Human-Scale / Gemini 4 Hydrogen) */}
        <ModelAutoProfileBar
          activeProfileId={detectMatchingAutoProfile({
            architecture: {
              dim: snapshot.dim,
              numHeads: snapshot.numHeads,
              layersCount: snapshot.layersCount,
              hiddenDim: snapshot.hiddenDim,
              contextLength: snapshot.contextLength,
              subwordBuckets: snapshot.subwordBuckets,
            },
            slots: snapshot.slots,
            rounds: snapshot.rounds,
            wordRepetitionMode: snapshot.wordRepetitionMode,
            maxRepeatsPerWord: snapshot.maxRepeatsPerWord,
            generationMode,
          })}
          pendingProfile={pendingAutoProfile}
          snapshot={snapshot}
          isTraining={progress.active}
          lang={lang}
          onSelectProfile={handleSelectAutoProfile}
          onConfirmPendingProfile={() => {
            if (pendingAutoProfile) {
              applyAutoProfileDirectly(pendingAutoProfile, true);
              setPendingAutoProfile(null);
            }
          }}
          onCancelPendingProfile={() => setPendingAutoProfile(null)}
          onExportBlueprint={handleExportBlueprint}
          onSaveMarkdownBlueprint={handleSaveReportToFolder}
        />

        {/* Enterprise B2B Market Section (7 Languages) */}
        <EnterpriseB2BSection
          snapshot={snapshot}
          lang={lang}
          onOpenCertificate={() => setIsCertOpen(true)}
        />

        {/* 4-Column Tabular Metrics & Loss Curve */}
        <MetricsOverview snapshot={snapshot} lang={lang} />

        {/* Live Neural Network Graph */}
        <NeuralNetworkCanvas
          telemetry={telemetry}
          snapshot={snapshot}
          phase={networkPhase}
          isTraining={progress.active}
          lang={lang}
          onTriggerPulse={handleTriggerPulse}
          onApplyArchitecture={handleApplyArchitecture}
          onExportBlueprint={handleExportBlueprint}
        />

        {/* Self-Recognition & Autonomous Skill Evolution */}
        <SelfEvolutionPanel
          snapshot={snapshot}
          onToggleAutoEvolve={handleToggleAutoEvolve}
          onRunEvolutionCycle={handleRunEvolutionCycle}
          onAskSelf={handleAskSelf}
          onStageGapToTrain={handleStageGapToTrain}
          lang={lang}
        />

        {/* Complete Model Cognitive Levels, Capabilities & Skills Report */}
        <ModelCognitiveReport
          snapshot={snapshot}
          lang={lang}
          onAskFullReport={handleAskFullReport}
          onSaveReportFile={handleSaveReportToFolder}
        />

        {/* Row 1: Chat & Thinking + Reply Method Explanation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7">
            <ChatPanel
              snapshot={snapshot}
              persona={persona}
              onPersonaChange={handlePersonaChange}
              generationMode={generationMode}
              onGenerationModeChange={handleGenerationModeChange}
              decodingOptions={decodingOptions}
              onDecodingOptionsChange={handleDecodingOptionsChange}
              onlineLearningEnabled={onlineLearningEnabled}
              onToggleOnlineLearning={handleToggleOnlineLearning}
              onRlhfVote={handleRlhfVote}
              onRequestDpoCompare={handleRequestDpoCompare}
              onSelectDpoWinner={handleSelectDpoWinner}
              messages={messages}
              activeThinking={activeThinking}
              isThinking={isThinking}
              onSend={handleSendChat}
              onClearChat={handleClearChat}
              lang={lang}
            />
          </div>
          <div className="lg:col-span-5">
            <ReplyGuidePanel
              snapshot={snapshot}
              lang={lang}
              activeDecodingMethod={decodingOptions.method}
              activeGenerationMode={generationMode}
            />
          </div>
        </div>

        {/* Row 2: Training Studio + Training Method Explanation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7">
            <TrainingStudio
              trainText={trainText}
              onTrainTextChange={handleTrainTextChange}
              slots={slots}
              onSlotsChange={handleSlotsChange}
              rounds={rounds}
              onRoundsChange={handleRoundsChange}
              wordRepetitionMode={wordRepetitionMode}
              onWordRepetitionModeChange={handleWordRepetitionModeChange}
              maxRepeatsPerWord={maxRepeatsPerWord}
              onMaxRepeatsPerWordChange={handleMaxRepeatsChange}
              trainingMethod={trainingMethod}
              onTrainingMethodChange={handleTrainingMethodChange}
              onlineLearningEnabled={onlineLearningEnabled}
              onToggleOnlineLearning={handleToggleOnlineLearning}
              progress={progress}
              onStartTraining={handleStartTraining}
              onStopTraining={handleStopTraining}
              lang={lang}
              onSamplesInserted={({ mode, count, categoryLabel }) =>
                appendLog(
                  `تم ${mode === 'replace' ? 'إدراج' : 'إضافة'} ${count} نص تدريب من مجال «${categoryLabel}» في حقل التدريب.`,
                  'info',
                  true
                )
              }
            />
          </div>
          <div className="lg:col-span-5">
            <TrainingGuidePanel
              snapshot={snapshot}
              lang={lang}
              activeTrainingMethod={trainingMethod}
            />
          </div>
        </div>

        {/* Architecture Inspector, Examples Table & Live Log */}
        <ArchitectureInspector
          snapshot={snapshot}
          examples={examples}
          logs={logs}
          lang={lang}
          diskStatus={diskStatus}
          isDiskSyncing={isDiskSyncing}
          onExportZip={handleExportZip}
          onImportFile={handleImportFile}
          onResetAll={handleResetAll}
          onClearLogs={() => {
            void clearServerLogs().then((res) => {
              setLogs(res.logs);
              setDiskStatus(res.status);
            });
          }}
          onLoadWarehouseReplay={handleStageWarehouseReplay}
          onSaveDiskWarehouse={handleSaveDiskWarehouseNow}
          onReloadDiskWarehouse={handleReloadDiskWarehouseNow}
          onClearDiskWarehouse={handleClearDiskFolder}
          onPreviewDiskFile={previewDiskWarehouseFile}
          onSaveZipToFolder={handleSaveZipToFolder}
          onRestoreZipFromFolder={handleRestoreZipFromFolder}
          onDeleteZipFromFolder={handleDeleteZipFromFolder}
          onSaveTrainingFolder={handleSaveTrainingFolder}
          onClearTrainingFolder={handleClearTrainingFolder}
          onPreviewTrainingFile={previewTrainingDiskFile}
          onPreviewAppStateFile={previewAppStateDiskFile}
          onPreviewReportFile={previewReportDiskFile}
          onClearReportsFolder={handleClearReportsFolder}
        />
      </main>

      <QualityCertificateModal
        isOpen={isCertOpen}
        onClose={() => setIsCertOpen(false)}
        snapshot={snapshot}
        lang={lang}
      />
    </div>
  );
}
