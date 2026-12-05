import { Brain, Check, Cpu, Download, RotateCcw, Sparkles } from 'lucide-react';
import {
  assessArchitectureScale,
  MACRO_SCALE_PRESETS,
  MODEL_AUTO_PROFILES,
} from '../engine/likeMeEngine';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type {
  ArchitectureScaleAssessment,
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
}

function profileIcon(id: ModelAutoProfile['id']) {
  switch (id) {
    case 'small':
      return Cpu;
    case 'market':
      return Sparkles;
    case 'human':
      return Brain;
  }
}

function profileAccent(id: ModelAutoProfile['id'], active: boolean): string {
  if (!active) {
    return 'border-slate-800 bg-[#070B14] text-slate-200 hover:border-slate-700';
  }
  switch (id) {
    case 'small':
      return 'border-emerald-500/60 bg-emerald-500/10 text-emerald-100';
    case 'market':
      return 'border-sky-500/60 bg-sky-500/10 text-sky-100';
    case 'human':
      return 'border-amber-500/60 bg-amber-500/10 text-amber-100';
  }
}

function iconColor(id: ModelAutoProfile['id'], active: boolean): string {
  if (!active) return 'text-slate-400';
  switch (id) {
    case 'small':
      return 'text-emerald-400';
    case 'market':
      return 'text-sky-400';
    case 'human':
      return 'text-amber-400';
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
}: ModelAutoProfileBarProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const activeProfile = MODEL_AUTO_PROFILES.find((p) => p.id === activeProfileId);
  const isRtl = lang === 'ar';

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
    }
  };

  return (
    <section
      id="model-auto-profiles"
      aria-label="Auto-Configuration Profiles"
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5 ${isRtl ? 'text-right' : 'text-left'}`}>
        <div>
          <h2 className="font-display text-sm font-bold text-slate-100 sm:text-base">
            {t.profilesTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {t.profilesDesc}
          </p>
        </div>

        <span className="font-mono text-xs text-slate-300 tabular-nums">
          {activeProfile
            ? `${t.activeProfile}: ${getLocalizedProfileInfo(activeProfile.id).label}`
            : t.manualProfile}
        </span>
      </div>

      <div className="p-4 space-y-3">
        <div className={`grid grid-cols-1 gap-3 md:grid-cols-3 ${isRtl ? 'text-right' : 'text-left'}`}>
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
                  onClick={() => onSelectProfile(profile)}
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
                    {loc.subtitle}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {loc.desc}
                  </p>
                </button>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">
                    {profile.wordRepetitionMode === 'unique'
                      ? (lang === 'ar' ? 'كلمة واحدة (1×)' : 'Single Word (1x)')
                      : (lang === 'ar' ? `تكرار حتى ${profile.maxRepeatsPerWord}×/كلمة` : `Repeat up to ${profile.maxRepeatsPerWord}x/word`)}
                    {' · '}
                    {lang === 'ar' ? `سياق ${profile.architecture.contextLength}` : `Ctx ${profile.architecture.contextLength}`}
                  </span>

                  {macroPreset && (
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
                      <span>
                        {macroPreset.id === 'market_70b'
                          ? (lang === 'ar' ? 'مخطط 70B+ الكامل' : '70B+ Blueprint')
                          : (lang === 'ar' ? 'مخطط 100T وصلة' : '100T Synapses')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {pendingProfile && (
          <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs ${isRtl ? 'text-right' : 'text-left'}`}>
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
