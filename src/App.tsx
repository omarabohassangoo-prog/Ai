import { useCallback, useRef, useState } from 'react';
import { ArchitectureInspector } from './components/ArchitectureInspector';
import { ChatPanel } from './components/ChatPanel';
import { MetricsOverview } from './components/MetricsOverview';
import { NeuralNetworkCanvas } from './components/NeuralNetworkCanvas';
import { ReplyGuidePanel } from './components/ReplyGuidePanel';
import { SelfEvolutionPanel } from './components/SelfEvolutionPanel';
import { TopBar } from './components/TopBar';
import { TrainingGuidePanel } from './components/TrainingGuidePanel';
import { TrainingStudio } from './components/TrainingStudio';
import {
  buildThinkingSteps,
  clampMaxRepeats,
  clampRounds,
  clampSlots,
  DEFAULT_PERSONA,
  detectMatchingAutoProfile,
  formatBytesCompact,
  formatCompactCountAr,
  LikeMeEngine,
  parseImportedModelFile,
} from './engine/likeMeEngine';
import { ModelAutoProfileBar } from './components/ModelAutoProfileBar';
import { EnterpriseB2BSection } from './components/EnterpriseB2BSection';
import { QualityCertificateModal } from './components/QualityCertificateModal';
import type {
  ArchitectureScaleAssessment,
  GenerationMode,
  LearnedExample,
  LogEntry,
  MemoryMessage,
  ModelAutoProfile,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkPhase,
  NetworkTelemetry,
  ReplyStrategy,
  TrainingProgress,
  WordRepetitionMode,
} from './types/model';
import type { AppLanguage } from './types/i18n';
import type { WorkerOutgoingMessage } from './workers/trainingWorker';

function formatNow(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const engineRef = useRef<LikeMeEngine>(new LikeMeEngine());
  const shouldStopRef = useRef<boolean>(false);
  const workerRef = useRef<Worker | null>(null);

  const [persona, setPersona] = useState<string>(DEFAULT_PERSONA);
  const [generationMode, setGenerationMode] =
    useState<GenerationMode>('adaptive');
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

  const [messages, setMessages] = useState<MemoryMessage[]>([]);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [activeThinking, setActiveThinking] = useState<string[] | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<ModelSnapshot>(() =>
    engineRef.current.getSnapshot(0)
  );
  const [examples, setExamples] = useState<LearnedExample[]>([]);
  const [telemetry, setTelemetry] = useState<NetworkTelemetry>(
    () => engineRef.current.lastTelemetry
  );
  const [networkPhase, setNetworkPhase] = useState<NetworkPhase>('idle');

  const [logs, setLogs] = useState<LogEntry[]>(() => [
    {
      id: 'init',
      timestamp: formatNow(),
      message: 'منصة الذكاء الاصطناعي الفائق جاهزة — فارغة تماماً — درّبها أنت — قانون: وزن فقط',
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

  const appendLog = useCallback(
    (message: string, level: LogEntry['level'] = 'info') => {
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
    },
    []
  );

  const syncModelState = useCallback((memoryCountOverride?: number) => {
    const engine = engineRef.current;
    setSnapshot(
      engine.getSnapshot(
        memoryCountOverride !== undefined ? memoryCountOverride : 0
      )
    );
    setExamples([...engine.examples]);
    setTelemetry({ ...engine.lastTelemetry });
  }, []);

  const handleSlotsChange = (raw: number) => {
    setSlots(raw);
    if (!Number.isNaN(raw) && raw >= 100 && raw <= 1000000) {
      engineRef.current.setSlotsPerWord(Math.floor(raw));
      setSnapshot(engineRef.current.getSnapshot(messages.length));
    }
  };

  const handleRoundsChange = (raw: number) => {
    setRounds(raw);
    if (!Number.isNaN(raw) && raw >= 1 && raw <= 1000) {
      engineRef.current.rounds = Math.floor(raw);
      setSnapshot(engineRef.current.getSnapshot(messages.length));
    }
  };

  const handleWordRepetitionModeChange = (mode: WordRepetitionMode) => {
    if (progress.active) return;
    setWordRepetitionMode(mode);
    engineRef.current.setWordRepetitionPolicy(mode, maxRepeatsPerWord);
    setSnapshot(engineRef.current.getSnapshot(messages.length));
    appendLog(
      mode === 'unique'
        ? 'تم ضبط سياسة القاموس: كلمة واحدة فقط مع تحديث خانات الوزن ومنع التكرار.'
        : `تم ضبط سياسة القاموس: السماح بالتكرار السياقي حتى ${clampMaxRepeats(maxRepeatsPerWord)} نسخ لكل كلمة لتحسين الرد.`,
      'info'
    );
  };

  const handleMaxRepeatsChange = (raw: number) => {
    if (progress.active) return;
    setMaxRepeatsPerWord(raw);
    if (!Number.isNaN(raw) && raw >= 2 && raw <= 50) {
      const clamped = clampMaxRepeats(raw);
      engineRef.current.setWordRepetitionPolicy(wordRepetitionMode, clamped);
      setSnapshot(engineRef.current.getSnapshot(messages.length));
    }
  };

  const handleApplyArchitecture = (nextConfig: NetworkArchitectureConfig) => {
    if (progress.active) return;
    const engine = engineRef.current;
    const { config, resetWeights } = engine.setArchitectureConfig(nextConfig);
    if (resetWeights) {
      setMessages([]);
      setIsThinking(false);
      setActiveThinking(null);
      setNetworkPhase('idle');
      syncModelState(0);
      appendLog(
        `تم تعديل أبعاد الشبكة إلى (${config.layersCount} طبقات × ${config.numHeads} رؤوس · بُعد ${config.dim}×${config.hiddenDim} · سياق ${config.contextLength}) وتصفير الأوزان القديمة.`,
        'warn'
      );
    } else {
      syncModelState(messages.length);
      appendLog(
        `تم ضبط أبعاد الشبكة: ${config.layersCount} طبقات × ${config.numHeads} رؤوس · بُعد ${config.dim}×${config.hiddenDim} · سياق ${config.contextLength} كلمة · ${config.subwordBuckets} جذر صرفي.`,
        'info'
      );
    }
  };

  const handleSelectAutoProfile = (profile: ModelAutoProfile) => {
    if (progress.active) return;
    const engine = engineRef.current;
    const hasWeights = engine.layers.length > 0 || engine.vocab.length > 0;
    const archChanged =
      profile.architecture.dim !== engine.dim ||
      profile.architecture.layersCount !== engine.layersCount ||
      profile.architecture.numHeads !== engine.numHeads ||
      profile.architecture.hiddenDim !== engine.hiddenDim ||
      profile.architecture.contextLength !== engine.contextLength ||
      profile.architecture.subwordBuckets !== engine.subwordBuckets;

    if (hasWeights && archChanged) {
      setPendingAutoProfile(profile);
      return;
    }

    applyAutoProfileDirectly(profile, archChanged && hasWeights);
  };

  const applyAutoProfileDirectly = (
    profile: ModelAutoProfile,
    didResetWeights: boolean
  ) => {
    const engine = engineRef.current;
    if (didResetWeights) {
      setMessages([]);
      setIsThinking(false);
      setActiveThinking(null);
      setNetworkPhase('idle');
    }
    engine.setArchitectureConfig(profile.architecture);
    engine.setSlotsPerWord(profile.slots);
    engine.rounds = profile.rounds;
    engine.setWordRepetitionPolicy(
      profile.wordRepetitionMode,
      profile.maxRepeatsPerWord
    );
    setGenerationMode(profile.generationMode);
    engine.autoEvolveEnabled = profile.autoEvolveEnabled;

    setSlots(profile.slots);
    setRounds(profile.rounds);
    setWordRepetitionMode(profile.wordRepetitionMode);
    setMaxRepeatsPerWord(profile.maxRepeatsPerWord);

    syncModelState(didResetWeights ? 0 : messages.length);
    appendLog(
      `تم تطبيق النمط التلقائي «${profile.label}» بنجاح (${profile.architecture.layersCount}×${profile.architecture.dim} · ${profile.slots.toLocaleString('en-US')} خانة · جولات ${profile.rounds}).`,
      didResetWeights ? 'warn' : 'success'
    );
  };

  const handleExportBlueprint = (
    config: NetworkArchitectureConfig,
    assessment: ArchitectureScaleAssessment
  ) => {
    const engine = engineRef.current;
    const blueprint = {
      name: 'like-me-scale-blueprint',
      tier: assessment.tierCategory,
      tier_label: assessment.tierLabel,
      architecture: {
        dim: config.dim,
        layers: config.layersCount,
        num_heads: config.numHeads,
        head_dim: Math.floor(config.dim / config.numHeads),
        hidden_dim: config.hiddenDim,
        context_length: config.contextLength,
        subword_buckets: config.subwordBuckets,
        per_word_slots: engine.slots,
      },
      estimates: {
        shared_parameters: assessment.sharedParams,
        training_ram_adamw_fp32: formatBytesCompact(assessment.adamWBytes),
        inference_ram_bf16: formatBytesCompact(assessment.bf16Bytes),
        required_h100_80gb_gpus: assessment.requiredH100Gpus,
        human_brain_synapse_ratio: Number(
          assessment.humanBrainSynapseRatio.toFixed(6)
        ),
      },
      local_corpus_snapshot: {
        trained_vocab: engine.vocab.length,
        trained_examples: engine.examples.length,
        total_train_steps: engine.totalTrain,
      },
    };
    const blob = new Blob([JSON.stringify(blueprint, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `like-me-blueprint-${config.layersCount}x${config.dim}.json`;
    link.click();
    URL.revokeObjectURL(url);
    appendLog(
      `تم تصدير مخطط البنية (${config.layersCount}×${config.dim} · ~${formatCompactCountAr(assessment.sharedParams)} معامِل · ${formatBytesCompact(assessment.adamWBytes)} RAM).`,
      'success'
    );
  };

  const handleStartTraining = async (customRounds?: number) => {
    if (progress.active) return;

    const trimmed = trainText.trim();
    if (!trimmed) {
      appendLog('الصق نص التدريب أولاً قبل البدء.', 'warn');
      return;
    }

    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 2);

    if (lines.length === 0) {
      appendLog('كل سطر يجب أن يحتوي على أكثر من حرفين.', 'warn');
      return;
    }

    const activeSlots = clampSlots(slots);
    const activeRounds = clampRounds(customRounds ?? rounds);
    const activeMaxRepeats = clampMaxRepeats(maxRepeatsPerWord);

    setSlots(activeSlots);
    setRounds(activeRounds);
    setMaxRepeatsPerWord(activeMaxRepeats);

    const engine = engineRef.current;
    engine.setSlotsPerWord(activeSlots);
    engine.rounds = activeRounds;
    engine.setWordRepetitionPolicy(wordRepetitionMode, activeMaxRepeats);
    shouldStopRef.current = false;

    const total = lines.length * activeRounds;
    let done = 0;
    let latestLoss = engine.lossHistory[engine.lossHistory.length - 1] ?? 0;

    setNetworkPhase('training');
    setProgress({
      active: true,
      percent: 0,
      done: 0,
      total,
      currentRound: 1,
      totalRounds: activeRounds,
      slots: activeSlots,
      currentLoss: null,
    });

    // Prefer dedicated Web Worker for non-blocking 4-layer backpropagation
    let workerSucceeded = false;
    if (typeof Worker !== 'undefined') {
      try {
        await new Promise<void>((resolve, reject) => {
          const worker = new Worker(
            new URL('./workers/trainingWorker.ts', import.meta.url),
            { type: 'module' }
          );
          workerRef.current = worker;

          worker.onmessage = (ev: MessageEvent<WorkerOutgoingMessage>) => {
            const msg = ev.data;
            if (msg.type === 'progress') {
              done = msg.done;
              latestLoss = msg.currentLoss;
              setProgress({
                active: true,
                percent: msg.percent,
                done: msg.done,
                total: msg.total,
                currentRound: msg.currentRound,
                totalRounds: msg.totalRounds,
                slots: activeSlots,
                currentLoss: msg.currentLoss,
              });
              setSnapshot(msg.snapshot);
              setTelemetry(msg.telemetry);
            } else if (msg.type === 'complete') {
              done = msg.done;
              latestLoss = msg.latestLoss;
              engine.hydrateState(msg.state);
              setSnapshot(engine.getSnapshot(messages.length));
              setExamples([...engine.examples]);
              setTelemetry({ ...engine.lastTelemetry });
              if (msg.stopped) {
                appendLog(
                  `تم إيقاف التدريب عند الخطوة ${msg.done} من ${msg.total}.`,
                  'warn'
                );
              } else {
                appendLog(
                  `اكتمل تدريب ${msg.done} خطوة (Web Worker · ${engine.layersCount} طبقات × ${engine.numHeads} رؤوس · بُعد ${engine.dim} · AdamW) · ${activeRounds} جولة · ${activeSlots.toLocaleString('en-US')} خانة/كلمة · كلمات: ${engine.vocab.length} · Loss: ${msg.latestLoss.toFixed(3)}`,
                  'success'
                );
                if (msg.evoSummary) {
                  appendLog(msg.evoSummary, 'info');
                }
              }
              worker.terminate();
              workerRef.current = null;
              workerSucceeded = true;
              resolve();
            }
          };

          worker.onerror = (err) => {
            worker.terminate();
            workerRef.current = null;
            reject(err);
          };

          worker.postMessage({
            type: 'start',
            state: engine.serializeState(),
            lines,
            slots: activeSlots,
            rounds: activeRounds,
            memoryCount: messages.length,
          });
        });
      } catch {
        workerSucceeded = false;
      }
    }

    if (!workerSucceeded) {
      for (let r = 0; r < activeRounds; r++) {
        for (const line of lines) {
          if (shouldStopRef.current) break;
          latestLoss = engine.trainLine(line);
          done += 1;

          if (done % 4 === 0 || done === total) {
            const percent = Math.round((done / total) * 100);
            setProgress({
              active: true,
              percent,
              done,
              total,
              currentRound: r + 1,
              totalRounds: activeRounds,
              slots: activeSlots,
              currentLoss: latestLoss,
            });
            setSnapshot(engine.getSnapshot(messages.length));
            setTelemetry({ ...engine.lastTelemetry });
            await sleep(5);
          }
        }
        if (shouldStopRef.current) break;
      }

      setSnapshot(engine.getSnapshot(messages.length));
      setExamples([...engine.examples]);
      setTelemetry({ ...engine.lastTelemetry });

      if (shouldStopRef.current) {
        appendLog(
          `تم إيقاف التدريب عند الخطوة ${done} من ${total}.`,
          'warn'
        );
      } else {
        appendLog(
          `اكتمل تدريب ${done} خطوة · ${activeRounds} جولة · ${activeSlots.toLocaleString('en-US')} خانة/كلمة · كلمات: ${engine.vocab.length} · أمثلة: ${engine.examples.length} · Loss: ${latestLoss.toFixed(3)}`,
          'success'
        );
        if (engine.autoEvolveEnabled && engine.vocab.length >= 2) {
          const evo = engine.runSelfEvolutionCycle();
          if (evo.ran) {
            setSnapshot(engine.getSnapshot(messages.length));
            setExamples([...engine.examples]);
            setTelemetry({ ...engine.lastTelemetry });
            appendLog(evo.summary, 'info');
          }
        }
      }
    }

    await sleep(600);
    setNetworkPhase('idle');
    setProgress((prev) => ({ ...prev, active: false }));
  };

  const handleStopTraining = () => {
    shouldStopRef.current = true;
    workerRef.current?.postMessage({ type: 'stop' });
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
    setSnapshot(engineRef.current.getSnapshot(withUser.length));

    setIsThinking(true);
    setActiveThinking(null);
    setNetworkPhase('thinking');
    const engine = engineRef.current;
    if (engine.vocab.length > 0) {
      setTelemetry({ ...engine.inspectText(query) });
    }
    await sleep(320);

    let replyText = '';
    let matchedInfo: MemoryMessage['matchedExample'];
    let steps: string[] = buildThinkingSteps(
      query,
      withUser.length,
      engine.contextLength,
      engine.layersCount,
      engine.numHeads
    );
    let replyStrategy: ReplyStrategy | undefined;
    let confidence: number | undefined;

    if (engine.vocab.length < 5) {
      setActiveThinking(steps);
      await sleep(320);
      replyText =
        'أنا فارغ الآن، ما تدربت بعد. درّبني بنص من عندك في استوديو التدريب، وبعدين اسألني، وبرد عليك من اللي علمتني إياه.';
    } else {
      const historyForContext = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const gen = engine.generateReply(
        query,
        historyForContext,
        generationMode
      );
      if (gen && gen.thinkingSteps.length > 0) {
        steps = gen.thinkingSteps;
      }
      setActiveThinking(steps);
      await sleep(360);

      if (gen && gen.text) {
        replyText = gen.text;
        replyStrategy = gen.mode;
        confidence = gen.confidence;
        matchedInfo = {
          qText: gen.example.qText,
          aText: gen.example.aText,
          weight: gen.example.weight,
        };
        setNetworkPhase('answering');
        setTelemetry({ ...engine.inspectText(replyText) });
      } else {
        replyText =
          'فهمت سؤالك، بس ما عندي جواب واضح بعد، درّبني أكثر على هذا الموضوع وبرد عليك أحسن.';
      }
      const evoAction = engine.evolveFromChat(query, gen);
      if (evoAction) {
        appendLog(evoAction, 'info');
      }
    }

    const aiMsg: MemoryMessage = {
      id: `a-${Date.now()}`,
      role: 'ai',
      text: replyText,
      thinkingSteps: steps,
      matchedExample: matchedInfo,
      replyStrategy,
      confidence,
      timestamp: formatNow(),
    };

    const finalMessages = [...withUser, aiMsg].slice(-100);
    setMessages(finalMessages);
    setIsThinking(false);
    setActiveThinking(null);
    setSnapshot(engine.getSnapshot(finalMessages.length));
    setExamples([...engine.examples]);
    setTelemetry({ ...engine.lastTelemetry });

    appendLog(`سألت: "${query}" — رد بعد تفكير: "${replyText}"`, 'info');
    setTimeout(() => setNetworkPhase('idle'), 900);
  };

  const handleClearChat = () => {
    setMessages([]);
    setSnapshot(engineRef.current.getSnapshot(0));
    appendLog('تم مسح ذاكرة المحادثة.', 'info');
  };

  const handleExportZip = async () => {
    if (isExporting) return;
    setIsExporting(true);
    appendLog('جارٍ تجهيز حزمة النموذج والأوزان للتصدير...', 'info');
    try {
      const simplifiedMemory = messages.map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const blob = await engineRef.current.exportZipBlob(
        persona,
        simplifiedMemory
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'like-me-model.zip';
      link.click();
      URL.revokeObjectURL(url);
      appendLog('تم تصدير النموذج بنجاح (like-me-model.zip).', 'success');
    } catch {
      appendLog('تعذر تصدير ملف النموذج.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const { modelData, weightsData } = await parseImportedModelFile(file);
      const importedMeta = engineRef.current.applyImportedModel(
        modelData,
        weightsData
      );

      if (importedMeta.persona) {
        setPersona(importedMeta.persona);
      }

      let nextMessages = messages;
      if (importedMeta.memory) {
        nextMessages = importedMeta.memory.map((item, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          role: item.role === 'user' ? 'user' : 'ai',
          text: item.text,
          timestamp: formatNow(),
        }));
        setMessages(nextMessages);
      }

      setSlots(engineRef.current.slots);
      setRounds(engineRef.current.rounds);
      setWordRepetitionMode(engineRef.current.wordRepetitionMode);
      setMaxRepeatsPerWord(engineRef.current.maxRepeatsPerWord);
      syncModelState(nextMessages.length);
      appendLog(
        `تم استيراد النموذج بنجاح — المفردات: ${engineRef.current.vocab.length} · الأمثلة: ${engineRef.current.examples.length}`,
        'success'
      );
    } catch {
      appendLog(
        'الملف غير صالح — يرجى اختيار ملف model.json أو حزمة ZIP مصدرة من نفس النسخة.',
        'error'
      );
    }
  };

  const handleResetAll = () => {
    shouldStopRef.current = true;
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    engineRef.current.reset();
    setMessages([]);
    setIsThinking(false);
    setActiveThinking(null);
    setNetworkPhase('idle');
    setProgress((prev) => ({ ...prev, active: false }));
    syncModelState(0);
    appendLog('تم تصفير النموذج والأوزان والذاكرة بالكامل.', 'warn');
  };

  const handleTriggerPulse = () => {
    const engine = engineRef.current;
    if (engine.layers.length === 0 || engine.vocab.length === 0) return;
    const sampleText =
      telemetry.activeTokens.length > 0
        ? telemetry.activeTokens.join(' ')
        : engine.vocab
            .slice(0, 6)
            .map((w, i) => engine.tokenBaseWords[i] || w)
            .join(' ');
    setNetworkPhase('thinking');
    setTelemetry({ ...engine.inspectText(sampleText) });
    setTimeout(() => setNetworkPhase('idle'), 900);
  };

  const handleToggleAutoEvolve = () => {
    const engine = engineRef.current;
    engine.autoEvolveEnabled = !engine.autoEvolveEnabled;
    setSnapshot(engine.getSnapshot(messages.length));
    appendLog(
      engine.autoEvolveEnabled
        ? 'تم تفعيل التطوير التلقائي لمهارات الرد والتدريب.'
        : 'تم إيقاف التطوير التلقائي مؤقتاً.',
      'info'
    );
  };

  const handleRunEvolutionCycle = () => {
    const engine = engineRef.current;
    setNetworkPhase('training');
    const evo = engine.runSelfEvolutionCycle();
    setSnapshot(engine.getSnapshot(messages.length));
    setExamples([...engine.examples]);
    setTelemetry({ ...engine.lastTelemetry });
    appendLog(evo.summary, evo.ran ? 'success' : 'warn');
    setTimeout(() => setNetworkPhase('idle'), 700);
  };

  const handleAskSelf = () => {
    void handleSendChat('من أنت؟ عرفني بنفسك وبخاناتك وتطورك');
  };

  const handleStageGapToTrain = (gapText: string) => {
    const clean = gapText.replace(/[؟?]+$/g, '').trim();
    const promptLine = `${clean}؟ `;
    setTrainText((prev) =>
      prev.trim() ? `${prev.trimEnd()}\n${promptLine}` : promptLine
    );
    appendLog(`تم إدراج فجوة التعلم «${clean}» في حقل التدريب لتعليمها.`, 'info');
  };

  return (
    <div id="top" className="min-h-screen bg-[#0B111E] text-slate-100" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <TopBar
        onExportZip={handleExportZip}
        isExporting={isExporting}
        lang={lang}
        onLanguageChange={setLang}
        onOpenCertificate={() => setIsCertOpen(true)}
      />

      <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 space-y-6">
        {/* Intro Header */}
        <section className="flex flex-col gap-2 border-b border-slate-800/80 pb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-100 sm:text-3xl">
              منصة الذكاء الاصطناعي الفائق — بنية كاملة بتعديل الوزن فقط
            </h1>
            <span className="text-xs text-slate-400">
              محرك عصبي محلي · {snapshot.layersCount} طبقات × {snapshot.numHeads} رؤوس · بُعد {snapshot.dim}×{snapshot.hiddenDim} · AdamW + Web Worker
            </span>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-400">
            {snapshot.wordRepetitionMode === 'unique'
              ? `قانون التشغيل الحالي: كلمة واحدة في القاموس لا تتكرر، ولكل كلمة ${snapshot.perWordSlots.toLocaleString('en-US')} خانة وزن تُحدَّد تلقائياً مع حفظ الأوزان السابقة.`
              : `قانون التشغيل الحالي: السماح بتكرار حتى ${snapshot.maxRepeatsPerWord} نسخ سياقية لكل كلمة (لكل نسخة ${snapshot.perWordSlots.toLocaleString('en-US')} خانة وزن) لفصل المعاني المتعددة وتحسين دقة الرد.`}{' '}
            يتدرب النموذج بالانتشار الخلفي الكامل عبر {snapshot.layersCount} طبقات متعددة الرؤوس (RMSNorm + SiLU + AdamW + {snapshot.subwordBuckets} جذر صرفي) ويدمج ذاكرة المحادثة لتوليد الردود عصبياً كلمة بكلمة.
          </p>
        </section>

        {/* Model Auto-Profile Bar (صغير / نفس السوق / نفس البشر) */}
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
        />

        {/* Enterprise B2B Market Section (7 Languages) */}
        <EnterpriseB2BSection
          snapshot={snapshot}
          lang={lang}
          onOpenCertificate={() => setIsCertOpen(true)}
        />

        {/* 4-Column Tabular Metrics & Loss Curve */}
        <MetricsOverview snapshot={snapshot} />

        {/* Live Neural Network Graph */}
        <NeuralNetworkCanvas
          telemetry={telemetry}
          snapshot={snapshot}
          phase={networkPhase}
          isTraining={progress.active}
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
        />

        {/* Row 1: Chat & Thinking + Reply Method Explanation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7">
            <ChatPanel
              snapshot={snapshot}
              persona={persona}
              onPersonaChange={setPersona}
              generationMode={generationMode}
              onGenerationModeChange={setGenerationMode}
              messages={messages}
              activeThinking={activeThinking}
              isThinking={isThinking}
              onSend={handleSendChat}
              onClearChat={handleClearChat}
            />
          </div>
          <div className="lg:col-span-5">
            <ReplyGuidePanel snapshot={snapshot} />
          </div>
        </div>

        {/* Row 2: Training Studio + Training Method Explanation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7">
            <TrainingStudio
              trainText={trainText}
              onTrainTextChange={setTrainText}
              slots={slots}
              onSlotsChange={handleSlotsChange}
              rounds={rounds}
              onRoundsChange={handleRoundsChange}
              wordRepetitionMode={wordRepetitionMode}
              onWordRepetitionModeChange={handleWordRepetitionModeChange}
              maxRepeatsPerWord={maxRepeatsPerWord}
              onMaxRepeatsPerWordChange={handleMaxRepeatsChange}
              progress={progress}
              onStartTraining={handleStartTraining}
              onStopTraining={handleStopTraining}
              onSamplesInserted={({ mode, count, categoryLabel }) =>
                appendLog(
                  `تم ${mode === 'replace' ? 'إدراج' : 'إضافة'} ${count} نص تدريب من مجال «${categoryLabel}» في حقل التدريب.`,
                  'info'
                )
              }
            />
          </div>
          <div className="lg:col-span-5">
            <TrainingGuidePanel snapshot={snapshot} />
          </div>
        </div>

        {/* Architecture Inspector, Examples Table & Live Log */}
        <ArchitectureInspector
          snapshot={snapshot}
          examples={examples}
          logs={logs}
          onExportZip={handleExportZip}
          onImportFile={handleImportFile}
          onResetAll={handleResetAll}
          onClearLogs={() => setLogs([])}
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
