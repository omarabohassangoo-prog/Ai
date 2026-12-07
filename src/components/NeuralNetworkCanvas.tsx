import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Cpu,
  Download,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import {
  ARCHITECTURE_PRESETS,
  assessArchitectureScale,
  formatBytesCompact,
  formatCompactCountAr,
  getValidHeadsForDim,
  MACRO_SCALE_PRESETS,
  normalizeBlueprintConfig,
} from '../engine/likeMeEngine';
import type {
  ArchitectureScaleAssessment,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkPhase,
  NetworkTelemetry,
} from '../types/model';

interface NeuralNetworkCanvasProps {
  telemetry: NetworkTelemetry;
  snapshot: ModelSnapshot;
  phase: NetworkPhase;
  isTraining: boolean;
  lang: AppLanguage;
  onTriggerPulse: () => void;
  onApplyArchitecture: (next: NetworkArchitectureConfig) => void;
  onExportBlueprint: (
    config: NetworkArchitectureConfig,
    assessment: ArchitectureScaleAssessment
  ) => void;
}

const DIM_OPTIONS = [
  16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 1024, 1600, 4096, 8192,
  16384, 24576, 32768, 65536, 163840,
];
const LAYER_OPTIONS = [
  1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 48, 80, 128, 160, 256, 310,
];
const HIDDEN_OPTIONS = [
  32, 48, 64, 96, 128, 192, 256, 384, 512, 576, 768, 1024, 1536, 4096, 6400, 16384,
  28672, 65536, 98304, 262144, 655360,
];
const CONTEXT_OPTIONS = [
  16, 24, 32, 48, 64, 96, 128, 256, 512, 1024, 2048, 8192, 32768, 131072,
];
const SUBWORD_OPTIONS = [
  128, 256, 512, 1024, 2048, 3072, 4096, 16384, 65536, 131072,
];

function phaseLabel(phase: NetworkPhase, initialized: boolean, lang: AppLanguage): string {
  const isAr = lang === 'ar';
  if (!initialized) return isAr ? 'فارغة (0 أوزان)' : 'Empty (0 weights)';
  switch (phase) {
    case 'training':
      return isAr ? 'تدريب حي وتحديث الأوزان' : 'Live training & weight updates';
    case 'thinking':
      return isAr ? 'تفكير وتمرير أمامي' : 'Thinking & forward pass';
    case 'answering':
      return isAr ? 'استخراج الرد من الأوزان' : 'Extracting reply from weights';
    default:
      return isAr ? 'مهيأة وجاهزة' : 'Initialized & ready';
  }
}

function configsEqual(
  a: NetworkArchitectureConfig,
  b: NetworkArchitectureConfig
): boolean {
  return (
    a.dim === b.dim &&
    a.numHeads === b.numHeads &&
    a.layersCount === b.layersCount &&
    a.hiddenDim === b.hiddenDim &&
    a.contextLength === b.contextLength &&
    a.subwordBuckets === b.subwordBuckets
  );
}

export const NeuralNetworkCanvas = memo(function NeuralNetworkCanvas({
  telemetry,
  snapshot,
  phase,
  isTraining,
  lang,
  onTriggerPulse,
  onApplyArchitecture,
  onExportBlueprint,
}: NeuralNetworkCanvasProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  const currentConfig: NetworkArchitectureConfig = useMemo(
    () => ({
      dim: snapshot.dim,
      numHeads: snapshot.numHeads,
      layersCount: snapshot.layersCount,
      hiddenDim: snapshot.hiddenDim,
      contextLength: snapshot.contextLength,
      subwordBuckets: snapshot.subwordBuckets,
    }),
    [
      snapshot.dim,
      snapshot.numHeads,
      snapshot.layersCount,
      snapshot.hiddenDim,
      snapshot.contextLength,
      snapshot.subwordBuckets,
    ]
  );

  const [draftConfig, setDraftConfig] =
    useState<NetworkArchitectureConfig>(currentConfig);
  const [showCustomControls, setShowCustomControls] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef<NetworkTelemetry>(telemetry);
  const configRef = useRef<NetworkArchitectureConfig>(currentConfig);
  const phaseRef = useRef<NetworkPhase>(phase);
  const isRtlRef = useRef<boolean>(isRtl);
  const pulseBoostRef = useRef<number>(0);
  const lastStepIdRef = useRef<number>(telemetry.stepId);

  useEffect(() => {
    isRtlRef.current = isRtl;
  }, [isRtl]);

  useEffect(() => {
    setDraftConfig(currentConfig);
    configRef.current = currentConfig;
  }, [currentConfig]);

  useEffect(() => {
    telemetryRef.current = telemetry;
    if (telemetry.stepId !== lastStepIdRef.current) {
      lastStepIdRef.current = telemetry.stepId;
      pulseBoostRef.current = 1;
    }
  }, [telemetry]);

  useEffect(() => {
    phaseRef.current = phase;
    if (phase !== 'idle') {
      pulseBoostRef.current = 1;
    }
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (width > 0 && height > 0) {
        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);

        const data = telemetryRef.current;
        const cfg = configRef.current;
        const curPhase = phaseRef.current;
        const rtl = isRtlRef.current;

        if (curPhase === 'idle') {
          pulseBoostRef.current = Math.max(0, pulseBoostRef.current - 0.015);
        } else {
          pulseBoostRef.current = 1;
        }

        const compactStages = cfg.layersCount > 8;
        const midLayerIdx = Math.ceil(cfg.layersCount / 2);
        const stageLabels: Array<{ title: string; sub: string }> = [
          { title: rtl ? 'التضمين' : 'Embed', sub: `Emb ${cfg.dim}` },
        ];
        for (let l = 1; l <= cfg.layersCount; l++) {
          if (compactStages) {
            stageLabels.push({
              title: rtl ? `ط${l}` : `L${l}`,
              sub:
                l === midLayerIdx
                  ? `${cfg.layersCount}L·${cfg.numHeads}H·${cfg.hiddenDim}`
                  : '',
            });
          } else {
            stageLabels.push({
              title: rtl ? `طبقة ${l}` : `Layer ${l}`,
              sub: `${cfg.numHeads}H·${cfg.hiddenDim}`,
            });
          }
        }
        stageLabels.push({ title: rtl ? 'الإخراج' : 'Output', sub: 'Head' });

        const nodesPerStage = [
          6,
          ...new Array<number>(cfg.layersCount).fill(6),
          5,
        ];

        const padX = compactStages ? 34 : cfg.layersCount >= 6 ? 44 : 56;
        const topPad = 24;
        const bottomPad = 48;
        const usableW = Math.max(200, width - padX * 2);
        const usableH = Math.max(120, height - topPad - bottomPad);
        const stageCount = nodesPerStage.length;

        // RTL: stage 0 (Embedding) on the right, last stage (Head) on the left
        // LTR: stage 0 (Embedding) on the left, last stage (Head) on the right
        const positions: Array<Array<{ x: number; y: number }>> = [];
        for (let s = 0; s < stageCount; s++) {
          const x = rtl
            ? width - padX - (s / Math.max(1, stageCount - 1)) * usableW
            : padX + (s / Math.max(1, stageCount - 1)) * usableW;
          const count = nodesPerStage[s];
          const col: Array<{ x: number; y: number }> = [];
          for (let i = 0; i < count; i++) {
            const y = topPad + ((i + 0.5) / count) * usableH;
            col.push({ x, y });
          }
          positions.push(col);
        }

        // Draw edges between stages
        for (let s = 0; s < stageCount - 1; s++) {
          const fromNodes = positions[s];
          const toNodes = positions[s + 1];
          const mat = data.edgeMatrices[s];

          for (let i = 0; i < fromNodes.length; i++) {
            for (let j = 0; j < toNodes.length; j++) {
              const p1 = fromNodes[i];
              const p2 = toNodes[j];

              if (!data.initialized || !mat) {
                ctx.beginPath();
                ctx.setLineDash([3, 4]);
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
                ctx.lineWidth = compactStages ? 0.75 : 1;
                ctx.stroke();
                ctx.setLineDash([]);
                continue;
              }

              const w = mat[i]?.[j] ?? 0;
              const absW = Math.min(1, Math.abs(w) * 9);
              const isPositive = w >= 0;
              const alpha = (compactStages ? 0.05 : 0.08) + absW * 0.42;

              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = isPositive
                ? `rgba(16, 185, 129, ${alpha.toFixed(3)})`
                : `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
              ctx.lineWidth = (compactStages ? 0.55 : 0.7) + absW * 1.7;
              ctx.stroke();

              // Live travelling signal pulses on strong connections
              if (
                !prefersReducedMotion &&
                pulseBoostRef.current > 0.05 &&
                (i + j) % 2 === 0 &&
                absW > 0.12
              ) {
                const speed = curPhase === 'training' ? 1.55 : 1.05;
                const offset = (i * 0.21 + j * 0.37 + s * 0.19) % 1;
                const t = (elapsed * speed + offset) % 1;
                const px = p1.x + (p2.x - p1.x) * t;
                const py = p1.y + (p2.y - p1.y) * t;

                ctx.beginPath();
                ctx.arc(px, py, compactStages ? 1.8 : 2.2, 0, Math.PI * 2);
                ctx.fillStyle =
                  curPhase === 'thinking'
                    ? `rgba(245, 158, 11, ${(0.75 * pulseBoostRef.current).toFixed(2)})`
                    : `rgba(52, 211, 153, ${(0.8 * pulseBoostRef.current).toFixed(2)})`;
                ctx.fill();

                if (curPhase === 'training' && (i + j) % 3 === 0) {
                  const bt = 1 - ((elapsed * 1.2 + offset) % 1);
                  const bx = p1.x + (p2.x - p1.x) * bt;
                  const by = p1.y + (p2.y - p1.y) * bt;
                  ctx.beginPath();
                  ctx.arc(bx, by, compactStages ? 1.5 : 1.8, 0, Math.PI * 2);
                  ctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
                  ctx.fill();
                }
              }
            }
          }
        }

        // Draw nodes & stage labels
        for (let s = 0; s < stageCount; s++) {
          const nodes = positions[s];
          const stageEnergy = data.layerEnergies[s] ?? 0;

          for (let i = 0; i < nodes.length; i++) {
            const { x, y } = nodes[i];
            const wave =
              data.initialized && !prefersReducedMotion
                ? 0.5 +
                  0.5 *
                    Math.sin(
                      elapsed * (curPhase === 'idle' ? 1.8 : 4.2) - s * 0.7 + i * 0.9
                    )
                : 0;

            const activeLevel = data.initialized
              ? Math.min(
                  1,
                  0.25 + stageEnergy * 0.65 + wave * 0.25 * pulseBoostRef.current
                )
              : 0;

            const baseRadius = compactStages ? 4.4 : 5.5;
            const radius = data.initialized
              ? baseRadius + activeLevel * (compactStages ? 1.8 : 2.5)
              : baseRadius;

            if (data.initialized && activeLevel > 0.35) {
              ctx.beginPath();
              ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
              ctx.fillStyle =
                curPhase === 'thinking'
                  ? `rgba(245, 158, 11, ${(activeLevel * 0.14).toFixed(3)})`
                  : `rgba(16, 185, 129, ${(activeLevel * 0.16).toFixed(3)})`;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            if (!data.initialized) {
              ctx.fillStyle = '#0B111E';
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 1.4;
            } else {
              const fillAlpha = (0.35 + activeLevel * 0.65).toFixed(2);
              ctx.fillStyle =
                s === stageCount - 1
                  ? `rgba(56, 189, 248, ${fillAlpha})`
                  : curPhase === 'thinking'
                    ? `rgba(245, 158, 11, ${fillAlpha})`
                    : `rgba(16, 185, 129, ${fillAlpha})`;
              ctx.strokeStyle = '#070B14';
              ctx.lineWidth = 1.4;
            }
            ctx.fill();
            ctx.stroke();
          }

          // Stage footer labels
          const colX = positions[s][0].x;
          ctx.textAlign = 'center';
          ctx.fillStyle = data.initialized ? '#E2E8F0' : '#64748B';
          ctx.font = compactStages
            ? '600 9.5px "IBM Plex Sans Arabic", system-ui, sans-serif'
            : '600 11px "IBM Plex Sans Arabic", system-ui, sans-serif';
          ctx.fillText(stageLabels[s].title, colX, height - 22);

          if (stageLabels[s].sub) {
            ctx.fillStyle = '#64748B';
            ctx.font = '400 10px "IBM Plex Mono", monospace';
            ctx.fillText(stageLabels[s].sub, colX, height - 8);
          }
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hasTrainedWeights = snapshot.totalWeights > 0;
  const hasPendingDraft = !configsEqual(draftConfig, currentConfig);

  const draftAssessment = useMemo(
    () => assessArchitectureScale(draftConfig),
    [draftConfig]
  );

  const validHeads = useMemo(
    () => getValidHeadsForDim(draftConfig.dim),
    [draftConfig.dim]
  );

  const dimOptions = useMemo(
    () =>
      DIM_OPTIONS.includes(draftConfig.dim)
        ? DIM_OPTIONS
        : [...DIM_OPTIONS, draftConfig.dim].sort((a, b) => a - b),
    [draftConfig.dim]
  );
  const layerOptions = useMemo(
    () =>
      LAYER_OPTIONS.includes(draftConfig.layersCount)
        ? LAYER_OPTIONS
        : [...LAYER_OPTIONS, draftConfig.layersCount].sort((a, b) => a - b),
    [draftConfig.layersCount]
  );
  const hiddenOptions = useMemo(
    () =>
      HIDDEN_OPTIONS.includes(draftConfig.hiddenDim)
        ? HIDDEN_OPTIONS
        : [...HIDDEN_OPTIONS, draftConfig.hiddenDim].sort((a, b) => a - b),
    [draftConfig.hiddenDim]
  );
  const contextOptions = useMemo(
    () =>
      CONTEXT_OPTIONS.includes(draftConfig.contextLength)
        ? CONTEXT_OPTIONS
        : [...CONTEXT_OPTIONS, draftConfig.contextLength].sort((a, b) => a - b),
    [draftConfig.contextLength]
  );
  const subwordOptions = useMemo(
    () =>
      SUBWORD_OPTIONS.includes(draftConfig.subwordBuckets)
        ? SUBWORD_OPTIONS
        : [...SUBWORD_OPTIONS, draftConfig.subwordBuckets].sort(
            (a, b) => a - b
          ),
    [draftConfig.subwordBuckets]
  );

  const handleSelectConfig = (partial: Partial<NetworkArchitectureConfig>) => {
    const normalized = normalizeBlueprintConfig(partial, draftConfig);
    setDraftConfig(normalized);
    const assessment = assessArchitectureScale(normalized);
    if (assessment.browserExecutable && !hasTrainedWeights) {
      onApplyArchitecture(normalized);
    }
  };

  const browserMaxPreset =
    ARCHITECTURE_PRESETS.find((p) => p.id === 'browser_max') ??
    ARCHITECTURE_PRESETS[ARCHITECTURE_PRESETS.length - 1];

  return (
    <section
      id="neural-network"
      aria-label={t.canvasTitle}
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-100">
            {t.canvasTitle} ({snapshot.layersCount} {t.canvasLayersLabel} ×{' '}
            {snapshot.numHeads} {t.canvasHeadsLabel} · {t.canvasDimLabel} {snapshot.dim})
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>{isRtl ? 'الحالة:' : 'Status:'} {phaseLabel(phase, telemetry.initialized, lang)}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono tabular-nums">
              {isRtl ? 'النبضة' : 'Pulse'} #{telemetry.stepId.toLocaleString('en-US')}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              {isRtl
                ? 'الأخضر: وزن موجب · الأزرق: وزن سالب · الذهبي: تفكير/تحديث'
                : 'Green: Pos weight · Blue: Neg weight · Amber: Thinking/Update'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCustomControls((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              showCustomControls
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showCustomControls
                ? (isRtl ? 'إخفاء الأبعاد المخصصة' : 'Hide Custom Dims')
                : (isRtl ? 'تعديل أبعاد الشبكة' : 'Edit Network Dimensions')}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerPulse}
            disabled={!telemetry.initialized}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t.canvasPulseBtn}</span>
          </button>
        </div>
      </div>

      {/* Network Architecture Presets, Human-Scale Ladder & Custom Dimensions */}
      <div className="border-b border-slate-800 bg-[#0E1626] px-5 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">
              {isRtl ? 'سعات المتصفح الفعلية:' : 'Browser Physical Capacities:'}
            </span>
            {ARCHITECTURE_PRESETS.map((preset) => {
              const isActive = configsEqual(draftConfig, preset.config);
              const isGemini4 =
                preset.id === 'gemini4_hydrogen' ||
                preset.id === 'gemini4_hydrogen_max';
              const displayLabel =
                preset.id === 'gemini4_hydrogen'
                  ? t.canvasGemini4CapLabel
                  : preset.id === 'gemini4_hydrogen_max'
                    ? t.canvasGemini4MaxCapLabel
                    : preset.label;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isTraining}
                  onClick={() => handleSelectConfig(preset.config)}
                  title={preset.summary}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer disabled:opacity-40 ${
                    isActive
                      ? isGemini4
                        ? 'border-violet-400/70 bg-violet-500/20 text-violet-100 font-semibold'
                        : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold'
                      : isGemini4
                        ? 'border-violet-500/35 bg-[#070B14] text-violet-200 hover:border-violet-400/60'
                        : 'border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span>{displayLabel}</span>
                  <span className={`${isRtl ? 'mr-1.5' : 'ml-1.5'} font-mono text-[10px] text-slate-400`}>
                    ({preset.config.layersCount}×{preset.config.dim})
                  </span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {isRtl ? 'أوزان النواة:' : 'Core Weights:'} ~{isRtl ? formatCompactCountAr(draftAssessment.sharedParams) : draftAssessment.sharedParams.toLocaleString('en-US')} (
            {formatBytesCompact(draftAssessment.adamWBytes)} RAM)
          </span>
        </div>

        {/* Scale Ladder up to Human Brain */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-semibold text-sky-300">
            {isRtl ? 'سُلّم التوسع حتى الحجم البشري (مخطط عتادي):' : 'Hardware Scale Ladder (Blueprint):'}
          </span>
          {MACRO_SCALE_PRESETS.map((preset) => {
            const isActive = configsEqual(draftConfig, preset.config);
            const isGemini4Frontier = preset.id === 'gemini4_frontier';
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isTraining}
                onClick={() => handleSelectConfig(preset.config)}
                title={preset.summary}
                className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer disabled:opacity-40 ${
                  isActive
                    ? isGemini4Frontier
                      ? 'border-violet-400/70 bg-violet-500/20 text-violet-100 font-semibold'
                      : 'border-sky-400/60 bg-sky-500/20 text-sky-200 font-semibold'
                    : isGemini4Frontier
                      ? 'border-violet-500/35 bg-[#070B14] text-violet-200 hover:border-violet-400/60'
                      : 'border-slate-700/80 bg-[#070B14] text-slate-300 hover:border-sky-500/40'
                }`}
              >
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        {showCustomControls && (
          <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label
                htmlFor="arch-dim"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {t.canvasDimLabel} (Dim)
              </label>
              <select
                id="arch-dim"
                value={draftConfig.dim}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ dim: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {dimOptions.map((v) => (
                  <option key={v} value={v}>
                    {v.toLocaleString('en-US')}
                    {v > 384 ? (isRtl ? ' (خادم/بشري)' : ' (Server/Human)') : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="arch-layers"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {t.canvasLayersLabel} (Layers)
              </label>
              <select
                id="arch-layers"
                value={draftConfig.layersCount}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ layersCount: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {layerOptions.map((v) => (
                  <option key={v} value={v}>
                    {v} {isRtl ? 'طبقة' : 'L'}{v > 16 ? (isRtl ? ' (خادم)' : ' (Server)') : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="arch-heads"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {t.canvasHeadsLabel} (Heads)
              </label>
              <select
                id="arch-heads"
                value={draftConfig.numHeads}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ numHeads: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {validHeads.map((h) => (
                  <option key={h} value={h}>
                    {h} ({Math.floor(draftConfig.dim / h)}/head)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="arch-hidden"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {isRtl ? 'البُعد المخفي (MLP)' : 'Hidden Dim (MLP)'}
              </label>
              <select
                id="arch-hidden"
                value={draftConfig.hiddenDim}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ hiddenDim: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {hiddenOptions.map((v) => (
                  <option key={v} value={v}>
                    {v.toLocaleString('en-US')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="arch-context"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {t.canvasContextLabel} (Tokens)
              </label>
              <select
                id="arch-context"
                value={draftConfig.contextLength}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ contextLength: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {contextOptions.map((v) => (
                  <option key={v} value={v}>
                    {v.toLocaleString('en-US')} {isRtl ? 'كلمة' : 'tok'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="arch-subword"
                className="mb-1 block text-[11px] text-slate-400"
              >
                {t.canvasSubwordLabel}
              </label>
              <select
                id="arch-subword"
                value={draftConfig.subwordBuckets}
                disabled={isTraining}
                onChange={(e) =>
                  handleSelectConfig({ subwordBuckets: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
              >
                {subwordOptions.map((v) => (
                  <option key={v} value={v}>
                    {v.toLocaleString('en-US')} {isRtl ? 'جذر' : 'roots'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Case A: Executable in browser, waiting user confirmation to reset trained weights */}
        {draftAssessment.browserExecutable &&
          hasTrainedWeights &&
          hasPendingDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
              <span className="text-amber-200">
                {isRtl
                  ? `تغيير أبعاد الشبكة من (${snapshot.layersCount}×${snapshot.dim}) إلى (${draftConfig.layersCount}×${draftConfig.dim}) يتطلب تصفير الأوزان القديمة مع بقاء نصوص التدريب جاهزة.`
                  : `Changing dimensions from (${snapshot.layersCount}×${snapshot.dim}) to (${draftConfig.layersCount}×${draftConfig.dim}) requires resetting weights while keeping training corpus.`}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() => onApplyArchitecture(draftConfig)}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.canvasApplyArch}</span>
                </button>
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() => setDraftConfig(currentConfig)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{t.cancel}</span>
                </button>
              </div>
            </div>
          )}

        {/* Case B: Macro / Frontier / Human-Scale exceeding physical browser RAM */}
        {!draftAssessment.browserExecutable && (
          <div className="rounded-lg border border-sky-500/35 bg-[#0A1424] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Cpu
                  className="mt-0.5 h-4 w-4 text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <div className="font-semibold text-sky-200">
                    {draftAssessment.tierLabel}
                  </div>
                  <p className="mt-1 text-slate-300 leading-relaxed">
                    {isRtl
                      ? `هذا المقياس يتجاوز ذاكرة المتصفح الفعلية (${draftAssessment.blockingReasons.join(' · ')})؛ لذلك تبقى الشبكة العاملة حالياً على (${snapshot.layersCount}×${snapshot.dim}) دون تجميد المتصفح، ويمكنك تصدير هذا المخطط لتشغيله على عتاد سحابي أو التبديل لأقصى سعة متصفح فعلية.`
                      : `This scale exceeds physical browser memory (${draftAssessment.blockingReasons.join(' · ')}); the active engine remains on (${snapshot.layersCount}×${snapshot.dim}) to prevent freezing. You can export this blueprint or run at maximum browser capacity.`}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-y border-slate-800 py-2.5 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-400">
                  {isRtl ? 'الوصلات / المعاملات' : 'Synapses / Parameters'}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                  {isRtl ? formatCompactCountAr(draftAssessment.sharedParams) : draftAssessment.sharedParams.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">
                  {isRtl ? 'ذاكرة التدريب (AdamW FP32)' : 'Training RAM (AdamW FP32)'}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
                  {formatBytesCompact(draftAssessment.adamWBytes)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">
                  {isRtl ? 'ذاكرة الاستدلال (BF16)' : 'Inference RAM (BF16)'}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-emerald-300 tabular-nums">
                  {formatBytesCompact(draftAssessment.bf16Bytes)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">
                  {draftAssessment.tierCategory === 'human_brain_equivalent'
                    ? (isRtl ? 'مقارنة بالدماغ البشري (100T)' : 'Human Brain Scale (100T)')
                    : (isRtl ? 'بطاقات H100 (80GB) المطلوبة' : 'H100 GPUs (80GB) Required')}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-sky-300 tabular-nums">
                  {draftAssessment.tierCategory === 'human_brain_equivalent'
                    ? `${Math.min(100, draftAssessment.humanBrainSynapseRatio * 100).toFixed(1)}% (~20W)`
                    : `${draftAssessment.requiredH100Gpus.toLocaleString('en-US')} GPU`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onExportBlueprint(draftConfig, draftAssessment)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.canvasExportBlueprint}</span>
                </button>

                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() => {
                    setDraftConfig(browserMaxPreset.config);
                    onApplyArchitecture(browserMaxPreset.config);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isRtl
                      ? `تشغيل بأقصى سعة متصفح فعلية (${browserMaxPreset.config.layersCount}×${browserMaxPreset.config.dim})`
                      : `Run at Max Browser Scale (${browserMaxPreset.config.layersCount}×${browserMaxPreset.config.dim})`}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDraftConfig(currentConfig)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{isRtl ? 'العودة للأبعاد النشطة' : 'Revert to Active Dims'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Main Live Graph */}
        <div className="lg:col-span-8 p-4">
          <div className="relative h-[270px] w-full overflow-hidden rounded-lg border border-slate-800/80 bg-[#070B14]">
            <canvas
              ref={canvasRef}
              className="block h-full w-full"
              aria-label={t.canvasTitle}
            />
            {!telemetry.initialized && (
              <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
                <span className="rounded-md bg-[#0B111E]/90 px-3 py-1 text-xs text-slate-400 border border-slate-800">
                  {isRtl
                    ? `الشبكة فارغة حالياً (0 أوزان · ${snapshot.layersCount} طبقات × بُعد ${snapshot.dim}) — ستنبض فور بدء التدريب`
                    : `Network empty (0 weights · ${snapshot.layersCount} layers × dim ${snapshot.dim}) — will pulse on train`}
                </span>
              </div>
            )}
          </div>

          {telemetry.activeTokens.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-slate-500">
                {isRtl ? 'الرموز النشطة في الطبقة:' : 'Active Layer Tokens:'}
              </span>
              <span className="font-mono text-slate-200">
                {telemetry.activeTokens.join(' ← ')}
              </span>
            </div>
          )}

          {telemetry.autoUpdatedSlots.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
              <span className="text-slate-500">
                {isRtl ? 'تحديث تلقائي للخانات (دون تكرار الكلمة):' : 'Auto slot updates (without repetition):'}
              </span>
              {telemetry.autoUpdatedSlots.slice(-2).map((item, idx) => (
                <span
                  key={`${item.wordId}-${idx}`}
                  className="font-mono text-emerald-300 tabular-nums"
                >
                  «{item.word}» ← [{item.selectedSlots.join(', ')}] · {isRtl ? 'محفوظة:' : 'preserved:'} {item.preservedSlotsCount}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Causal Attention & Head Softmax Inspector */}
        <div className={`lg:col-span-4 border-t border-slate-800 lg:border-t-0 ${isRtl ? 'lg:border-r' : 'lg:border-l'} lg:border-slate-800 p-4 flex flex-col justify-between gap-4 bg-[#0E1626]/60 rounded-b-xl lg:rounded-b-none ${isRtl ? 'lg:rounded-bl-xl' : 'lg:rounded-br-xl'}`}>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200">
                {isRtl ? 'انتباه الطبقة الأخيرة (Causal Attention)' : 'Last Layer Causal Attention'}
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {telemetry.attentionTokens.length}×
                {telemetry.attentionTokens.length}
              </span>
            </div>

            {telemetry.attentionMatrix.length === 0 ? (
              <div className="rounded-lg border border-slate-800/80 bg-[#070B14] py-6 text-center text-xs text-slate-500">
                {isRtl ? 'لا توجد مصفوفة انتباه نشطة بعد' : 'No active attention matrix yet'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#070B14] p-2.5">
                <div className="space-y-1">
                  {telemetry.attentionMatrix.map((row, rIdx) => (
                    <div key={rIdx} className="flex items-center gap-1.5">
                      <span className={`w-14 truncate text-[10px] text-slate-400 ${isRtl ? 'text-left' : 'text-right'}`}>
                        {telemetry.attentionTokens[rIdx]}
                      </span>
                      <div className="flex flex-1 gap-1">
                        {row.map((val, cIdx) => {
                          const isMasked = cIdx > rIdx;
                          const alpha = isMasked ? 0 : Math.min(1, 0.1 + val * 0.9);
                          return (
                            <div
                              key={cIdx}
                              title={
                                isMasked
                                  ? (isRtl ? 'محجوب (سببي)' : 'Masked (causal)')
                                  : `${telemetry.attentionTokens[rIdx]} -> ${telemetry.attentionTokens[cIdx]}: ${val.toFixed(2)}`
                              }
                              className="flex h-5 flex-1 items-center justify-center rounded-sm font-mono text-[9px] tabular-nums"
                              style={{
                                backgroundColor: isMasked
                                  ? 'rgba(15, 23, 42, 0.4)'
                                  : `rgba(16, 185, 129, ${alpha.toFixed(2)})`,
                                color:
                                  isMasked
                                    ? 'transparent'
                                    : val > 0.45
                                      ? '#022c22'
                                      : '#94a3b8',
                              }}
                            >
                              {isMasked ? '' : val.toFixed(1)}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-slate-200">
              {isRtl ? 'أعلى توقعات طبقة الإخراج (Head Softmax)' : 'Top Output Predictions (Head Softmax)'}
            </div>
            {telemetry.topPredictions.length === 0 ? (
              <div className="rounded-lg border border-slate-800/80 bg-[#070B14] py-4 text-center text-xs text-slate-500">
                {isRtl ? 'تظهر التوقعات بعد التدريب' : 'Predictions appear after training'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {telemetry.topPredictions.map((pred, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 text-xs">
                    <span className="w-20 truncate text-slate-200">
                      {pred.word}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-150"
                        style={{
                          width: `${Math.max(2, Math.round(pred.prob * 100))}%`,
                        }}
                      />
                    </div>
                    <span className={`w-11 font-mono text-[11px] text-slate-400 tabular-nums ${isRtl ? 'text-left' : 'text-right'}`}>
                      {(pred.prob * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
