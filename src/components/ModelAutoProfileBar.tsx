import { useState } from 'react';
import {
  Atom,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FileCode,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  assessArchitectureScale,
  buildGemini4HydrogenProfile,
  DEFAULT_GEMINI4_TEMPLATE_OPTIONS,
  generateModelMarkdownBlueprint,
  MACRO_SCALE_PRESETS,
  MODEL_AUTO_PROFILES,
} from '../engine/likeMeEngine';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type {
  ArchitectureScaleAssessment,
  Gemini4HydrogenTemplateOptions,
  ModelAutoProfile,
  ModelAutoProfileId,
  ModelSnapshot,
  NetworkArchitectureConfig,
} from '../types/model';

interface ModelAutoProfileBarProps {
  activeProfileId: ModelAutoProfileId;
  pendingProfile: ModelAutoProfile | null;
  snapshot: ModelSnapshot;
  isTraining: boolean;
  lang: AppLanguage;
  onSelectProfile: (profile: ModelAutoProfile) => void;
  onConfirmPendingProfile: () => void;
  onCancelPendingProfile: () => void;
  onExportBlueprint: (
    config: NetworkArchitectureConfig,
    assessment: ArchitectureScaleAssessment
  ) => void;
  onSaveMarkdownBlueprint?: (filename: string, content: string) => void;
}

function profileIcon(id: ModelAutoProfile['id']) {
  switch (id) {
    case 'small':
      return Cpu;
    case 'market':
      return Sparkles;
    case 'human':
      return Brain;
    case 'gemini4_hydrogen':
      return Atom;
  }
}

function profileAccent(id: ModelAutoProfile['id'], active: boolean): string {
  if (!active) {
    return id === 'gemini4_hydrogen'
      ? 'border-violet-500/35 bg-[#0A1022] text-slate-200 hover:border-violet-400/60'
      : 'border-slate-800 bg-[#070B14] text-slate-200 hover:border-slate-700';
  }
  switch (id) {
    case 'small':
      return 'border-emerald-500/60 bg-emerald-500/10 text-emerald-100';
    case 'market':
      return 'border-sky-500/60 bg-sky-500/10 text-sky-100';
    case 'human':
      return 'border-amber-500/60 bg-amber-500/10 text-amber-100';
    case 'gemini4_hydrogen':
      return 'border-violet-400/70 bg-violet-500/15 text-violet-50';
  }
}

function iconColor(id: ModelAutoProfile['id'], active: boolean): string {
  if (!active) {
    return id === 'gemini4_hydrogen' ? 'text-violet-400' : 'text-slate-400';
  }
  switch (id) {
    case 'small':
      return 'text-emerald-400';
    case 'market':
      return 'text-sky-400';
    case 'human':
      return 'text-amber-400';
    case 'gemini4_hydrogen':
      return 'text-violet-300';
  }
}

export function ModelAutoProfileBar({
  activeProfileId,
  pendingProfile,
  snapshot,
  isTraining,
  lang,
  onSelectProfile,
  onConfirmPendingProfile,
  onCancelPendingProfile,
  onExportBlueprint,
  onSaveMarkdownBlueprint,
}: ModelAutoProfileBarProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const activeProfile = MODEL_AUTO_PROFILES.find((p) => p.id === activeProfileId);
  const isRtl = lang === 'ar';

  const [showGemini4Customizer, setShowGemini4Customizer] = useState<boolean>(false);
  const [copiedProfileId, setCopiedProfileId] = useState<string | null>(null);
  const [templateOpts, setTemplateOpts] = useState<Gemini4HydrogenTemplateOptions>(
    DEFAULT_GEMINI4_TEMPLATE_OPTIONS
  );

  const handleCopyProfileMd = async (pId: string) => {
    const md = generateModelMarkdownBlueprint(pId);
    onSaveMarkdownBlueprint?.(`blueprint-${pId}.md`, md);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedProfileId(pId);
      window.setTimeout(() => setCopiedProfileId(null), 2000);
    } catch {}
  };

  const getLocalizedProfileInfo = (id: ModelAutoProfile['id']) => {
    switch (id) {
      case 'small':
        return {
          label: t.smallProfileLabel,
          subtitle: t.smallProfileSub,
          desc: t.smallProfileDesc,
        };
      case 'market':
        return {
          label: t.marketProfileLabel,
          subtitle: t.marketProfileSub,
          desc: t.marketProfileDesc,
        };
      case 'human':
        return {
          label: t.humanProfileLabel,
          subtitle: t.humanProfileSub,
          desc: t.humanProfileDesc,
        };
      case 'gemini4_hydrogen':
        return {
          label: t.gemini4ProfileLabel,
          subtitle: t.gemini4ProfileSub,
          desc: t.gemini4ProfileDesc,
        };
    }
  };

  const getBlueprintButtonLabel = (
    macroId: NonNullable<ModelAutoProfile['macroReferenceId']>
  ) => {
    if (macroId === 'market_70b') {
      return lang === 'ar' ? 'مخطط 70B+ الكامل' : '70B+ Blueprint';
    }
    if (macroId === 'gemini4_frontier') {
      return t.gemini4FrontierBlueprintBtn;
    }
    return lang === 'ar' ? 'مخطط 100T وصلة' : '100T Synapses';
  };

  const previewGemini4Profile = buildGemini4HydrogenProfile(templateOpts);

  return (
    <section
      id="model-auto-profiles"
      aria-label="Auto-Configuration Profiles"
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5 ${
          isRtl ? 'text-right' : 'text-left'
        }`}
      >
        <div>
          <h2 className="font-display text-sm font-bold text-slate-100 sm:text-base">
            {t.profilesTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">{t.profilesDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isTraining}
            onClick={() => setShowGemini4Customizer((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
              showGemini4Customizer
                ? 'border-violet-400/70 bg-violet-500/20 text-violet-100'
                : 'border-violet-500/40 bg-violet-500/10 text-violet-200 hover:border-violet-400/60'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            <span>{t.gemini4CustomToggleBtn}</span>
            {showGemini4Customizer ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {activeProfile
              ? `${t.activeProfile}: ${getLocalizedProfileInfo(activeProfile.id).label}`
              : t.manualProfile}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div
          className={`grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 ${
            isRtl ? 'text-right' : 'text-left'
          }`}
        >
          {MODEL_AUTO_PROFILES.map((profile) => {
            const isActive = activeProfileId === profile.id;
            const Icon = profileIcon(profile.id);
            const loc = getLocalizedProfileInfo(profile.id);
            const macroPreset = profile.macroReferenceId
              ? MACRO_SCALE_PRESETS.find((m) => m.id === profile.macroReferenceId)
              : undefined;

            return (
              <div
                key={profile.id}
                className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${profileAccent(
                  profile.id,
                  isActive
                )}`}
              >
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() =>
                    onSelectProfile(
                      profile.id === 'gemini4_hydrogen' ? previewGemini4Profile : profile
                    )
                  }
                  className={`${isRtl ? 'text-right' : 'text-left'} cursor-pointer disabled:opacity-45`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${iconColor(profile.id, isActive)}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-bold text-slate-100">
                        {loc.label}
                      </span>
                    </div>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-300">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.activated}</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-2 font-mono text-[11px] text-slate-300 tabular-nums">
                    {profile.id === 'gemini4_hydrogen'
                      ? previewGemini4Profile.subtitle
                      : loc.subtitle}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {loc.desc}
                  </p>
                </button>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">
                    {profile.wordRepetitionMode === 'unique'
                      ? lang === 'ar'
                        ? 'كلمة واحدة (1×)'
                        : 'Single Word (1x)'
                      : lang === 'ar'
                        ? `تكرار حتى ${
                            profile.id === 'gemini4_hydrogen'
                              ? previewGemini4Profile.maxRepeatsPerWord
                              : profile.maxRepeatsPerWord
                          }×/كلمة`
                        : `Repeat up to ${
                            profile.id === 'gemini4_hydrogen'
                              ? previewGemini4Profile.maxRepeatsPerWord
                              : profile.maxRepeatsPerWord
                          }x/word`}
                    {' · '}
                    {lang === 'ar'
                      ? `سياق ${
                          profile.id === 'gemini4_hydrogen'
                            ? previewGemini4Profile.architecture.contextLength
                            : profile.architecture.contextLength
                        }`
                      : `Ctx ${
                          profile.id === 'gemini4_hydrogen'
                            ? previewGemini4Profile.architecture.contextLength
                            : profile.architecture.contextLength
                        }`}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyProfileMd(profile.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-300 hover:text-indigo-200 cursor-pointer"
                      title={t.reportCopyMarkdownBtn}
                    >
                      {copiedProfileId === profile.id ? (
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <FileCode className="h-3 w-3 text-indigo-400" aria-hidden="true" />
                      )}
                      <span>
                        {copiedProfileId === profile.id
                          ? t.reportMarkdownCopied
                          : t.reportCopyMarkdownBtn}
                      </span>
                    </button>

                    {profile.id === 'gemini4_hydrogen' && (
                      <button
                        type="button"
                        onClick={() => setShowGemini4Customizer((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                        <span>{t.gemini4CustomToggleBtn}</span>
                      </button>
                    )}

                    {macroPreset && profile.macroReferenceId && (
                      <button
                        type="button"
                        onClick={() =>
                          onExportBlueprint(
                            macroPreset.config,
                            assessArchitectureScale(macroPreset.config)
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        <span>{getBlueprintButtonLabel(profile.macroReferenceId)}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {showGemini4Customizer && (
          <div
            className={`rounded-xl border border-violet-500/40 bg-[#080E1D] p-4 space-y-4 ${
              isRtl ? 'text-right' : 'text-left'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/90 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Atom className="h-4 w-4 text-violet-300" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-violet-100">
                    {t.gemini4CustomTitle}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {t.gemini4CustomSubtitle}
                </p>
              </div>

              <button
                type="button"
                disabled={isTraining}
                onClick={() => onSelectProfile(previewGemini4Profile)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.gemini4ApplyTemplateBtn}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* 1. Reasoning Depth Tier */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-200">
                  {t.gemini4ReasoningLabel}
                </span>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'balanced', label: t.gemini4ReasoningBalanced },
                      { id: 'deep_step_by_step', label: t.gemini4ReasoningDeep },
                      { id: 'max_precision', label: t.gemini4ReasoningMax },
                    ] as const
                  ).map((item) => {
                    const selected = templateOpts.reasoningTier === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isTraining}
                        onClick={() =>
                          setTemplateOpts((prev) => ({
                            ...prev,
                            reasoningTier: item.id,
                          }))
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          isRtl ? 'text-right' : 'text-left'
                        } ${
                          selected
                            ? 'border-violet-400/70 bg-violet-500/15 text-violet-100'
                            : 'border-slate-800 bg-[#0D1528] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Decoding Profile */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-200">
                  {t.gemini4DecodingLabel}
                </span>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'conversational_top_p', label: t.gemini4DecodingTopP },
                      { id: 'code_math_greedy', label: t.gemini4DecodingGreedy },
                      {
                        id: 'zero_repeat_contrastive',
                        label: t.gemini4DecodingContrastive,
                      },
                    ] as const
                  ).map((item) => {
                    const selected = templateOpts.decodingProfile === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isTraining}
                        onClick={() =>
                          setTemplateOpts((prev) => ({
                            ...prev,
                            decodingProfile: item.id,
                          }))
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          isRtl ? 'text-right' : 'text-left'
                        } ${
                          selected
                            ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                            : 'border-slate-800 bg-[#0D1528] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Training Pipeline */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-200">
                  {t.gemini4PipelineLabel}
                </span>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'gemini4_curriculum', label: t.gemini4PipelineCurriculum },
                      { id: 'dual_self_online', label: t.gemini4PipelineDual },
                      { id: 'sft_structured', label: t.gemini4PipelineSft },
                      { id: 'dpo_aligned', label: t.gemini4PipelineDpo },
                    ] as const
                  ).map((item) => {
                    const selected = templateOpts.trainingPipeline === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isTraining}
                        onClick={() =>
                          setTemplateOpts((prev) => ({
                            ...prev,
                            trainingPipeline: item.id,
                          }))
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          isRtl ? 'text-right' : 'text-left'
                        } ${
                          selected
                            ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100'
                            : 'border-slate-800 bg-[#0D1528] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. Strict Grounding Toggle */}
            <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-[#0D1528] px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={templateOpts.strictGrounding}
                disabled={isTraining}
                onChange={(e) =>
                  setTemplateOpts((prev) => ({
                    ...prev,
                    strictGrounding: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-violet-500"
              />
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{t.gemini4GroundingLabel}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {t.gemini4GroundingDesc}
                </p>
              </div>
              <span className="font-mono text-[11px] text-violet-300 tabular-nums">
                {previewGemini4Profile.subtitle}
              </span>
            </label>
          </div>
        )}

        {pendingProfile && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs ${
              isRtl ? 'text-right' : 'text-left'
            }`}
          >
            <span className="text-amber-200">
              {t.confirmResetMsg(
                snapshot.layersCount,
                snapshot.dim,
                pendingProfile.architecture.layersCount,
                pendingProfile.architecture.dim
              )}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isTraining}
                onClick={onConfirmPendingProfile}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.applyAndReset}</span>
              </button>
              <button
                type="button"
                disabled={isTraining}
                onClick={onCancelPendingProfile}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{t.cancel}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
