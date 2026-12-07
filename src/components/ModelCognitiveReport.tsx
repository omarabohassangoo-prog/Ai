import { memo, useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  Compass,
  Copy,
  Download,
  Eye,
  FileCode,
  GitBranch,
  Languages,
  MessageSquare,
  Scale,
  ShieldCheck,
  Sparkles,
  Split,
  UserCheck,
} from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { CognitiveMetricId, ModelCognitiveReport as CognitiveReportType, ModelSnapshot } from '../types/model';
import { generateModelMarkdownBlueprint } from '../engine/likeMeEngine';

interface ModelCognitiveReportProps {
  snapshot: ModelSnapshot;
  lang: AppLanguage;
  onAskFullReport: () => void;
  onSaveReportFile?: (filename: string, content: string) => void;
}

const METRIC_META: Record<
  CognitiveMetricId,
  {
    Icon: typeof Brain;
    barClass: string;
    textClass: string;
    borderClass: string;
  }
> = {
  ego: {
    Icon: UserCheck,
    barClass: 'bg-amber-400',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/25',
  },
  consciousness: {
    Icon: Eye,
    barClass: 'bg-sky-400',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-500/25',
  },
  perception: {
    Icon: Compass,
    barClass: 'bg-cyan-400',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-500/25',
  },
  thinking: {
    Icon: Brain,
    barClass: 'bg-violet-400',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-500/25',
  },
  analysis: {
    Icon: Split,
    barClass: 'bg-indigo-400',
    textClass: 'text-indigo-300',
    borderClass: 'border-indigo-500/25',
  },
  reasoning: {
    Icon: Scale,
    barClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/25',
  },
  deduction: {
    Icon: GitBranch,
    barClass: 'bg-fuchsia-400',
    textClass: 'text-fuchsia-300',
    borderClass: 'border-fuchsia-500/25',
  },
  selfCorrection: {
    Icon: ShieldCheck,
    barClass: 'bg-teal-400',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-500/25',
  },
};

const TIER_STYLES: Record<
  CognitiveReportType['cognitiveTier'],
  { text: string; bar: string; box: string }
> = {
  dormant: {
    text: 'text-slate-400',
    bar: 'bg-slate-500',
    box: 'border-slate-700 bg-slate-900/60',
  },
  awakening: {
    text: 'text-amber-300',
    bar: 'bg-amber-400',
    box: 'border-amber-500/30 bg-amber-500/10',
  },
  operational: {
    text: 'text-sky-300',
    bar: 'bg-sky-400',
    box: 'border-sky-500/30 bg-sky-500/10',
  },
  advanced: {
    text: 'text-emerald-300',
    bar: 'bg-emerald-400',
    box: 'border-emerald-500/30 bg-emerald-500/10',
  },
  frontier: {
    text: 'text-violet-300',
    bar: 'bg-violet-400',
    box: 'border-violet-500/40 bg-violet-500/10',
  },
};

export const ModelCognitiveReport = memo(function ModelCognitiveReport({
  snapshot,
  lang,
  onAskFullReport,
  onSaveReportFile,
}: ModelCognitiveReportProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';
  const [copied, setCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);

  const report = snapshot.selfReport.cognitiveReport;
  const tierStyle = TIER_STYLES[report.cognitiveTier];

  const handleCopyReport = async () => {
    const lines: string[] = [
      t.reportSectionTitle,
      `${t.reportOverallIndexLabel}: ${report.overallIndex}% — ${t.reportTierLabels[report.cognitiveTier]}`,
      `${t.reportLanguageDialogue}: ${report.languageDialogueLevel}% | ${t.reportTranslationLevel}: ${report.translationLevel}% | ${t.reportQueryComprehension}: ${report.queryComprehensionLevel}%`,
      '',
      `=== ${t.reportCognitiveAxesTitle} ===`,
      ...report.metrics.map(
        (m) =>
          `- ${t.reportMetricLabels[m.id].title}: ${m.score}% (${m.driverSummary})`
      ),
      '',
      `=== ${t.reportLanguagesTitle} ===`,
      ...report.learnedLanguages.map(
        (l) => `- ${l.nativeName}: ${l.proficiency}% (${l.wordCount} words)`
      ),
      '',
      `${t.reportStrengthsLabel}: ${report.strengthsSummary}`,
      `${t.reportLimitsLabel}: ${report.limitsSummary}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleCopyMarkdown = async () => {
    const md = generateModelMarkdownBlueprint('gemini4_hydrogen');
    onSaveReportFile?.('gemini4-hydrogen-blueprint.md', md);
    try {
      await navigator.clipboard.writeText(md);
      setMdCopied(true);
      window.setTimeout(() => setMdCopied(false), 2000);
    } catch {}
  };

  const handleExportJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      architecture: {
        layers: snapshot.layersCount,
        dim: snapshot.dim,
        numHeads: snapshot.numHeads,
        hiddenDim: snapshot.hiddenDim,
        contextLength: snapshot.contextLength,
        subwordBuckets: snapshot.subwordBuckets,
        vocabCount: snapshot.vocabCount,
        slotsPerWord: snapshot.perWordSlots,
        totalWeights: snapshot.totalWeights,
        totalTrainSteps: snapshot.totalTrain,
      },
      cognitiveReport: report,
    };

    const filename = `model-cognitive-report-${new Date().toISOString().slice(0, 10)}.json`;
    const jsonText = JSON.stringify(payload, null, 2);
    if (onSaveReportFile) {
      onSaveReportFile(filename, jsonText);
      return;
    }

    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="model-cognitive-report"
      aria-label={t.reportSectionTitle}
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-800 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5">
          <Activity
            className="mt-0.5 h-4 w-4 text-violet-400 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              {t.reportSectionTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {t.reportSectionSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAskFullReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.reportAskFullBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition-colors whitespace-nowrap cursor-pointer"
          >
            {mdCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <FileCode className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
            )}
            <span>{mdCopied ? t.reportMarkdownCopied : t.reportCopyMarkdownBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyReport()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{copied ? t.reportCopiedLabel : t.reportCopyTextBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.reportExportJsonBtn}</span>
          </button>
        </div>
      </div>

      {/* Overall Index Banner & Linguistic Telemetry */}
      <div className="border-b border-slate-800 bg-[#0C1322] px-5 py-3.5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 flex items-center gap-3">
            <div
              className={`rounded-lg border px-3.5 py-2 text-center ${tierStyle.box}`}
            >
              <div className="text-[10px] text-slate-400">
                {t.reportOverallIndexLabel}
              </div>
              <div
                className={`font-mono text-xl font-bold tabular-nums ${tierStyle.text}`}
              >
                {report.overallIndex}%
              </div>
            </div>
            <div>
              <div className={`text-xs font-semibold ${tierStyle.text}`}>
                {t.reportTierLabels[report.cognitiveTier]}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
                {snapshot.layersCount}L × {snapshot.dim}D · {snapshot.vocabCount} vocab · {snapshot.examplesCount} Q&amp;A
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-slate-800 bg-[#080D18] p-2.5 text-center">
              <div className="text-[10px] text-slate-400">{t.reportLanguageDialogue}</div>
              <div className="mt-1 font-mono text-sm font-bold text-sky-300 tabular-nums">
                {report.languageDialogueLevel}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080D18] p-2.5 text-center">
              <div className="text-[10px] text-slate-400">{t.reportTranslationLevel}</div>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-300 tabular-nums">
                {report.translationLevel}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080D18] p-2.5 text-center">
              <div className="text-[10px] text-slate-400">{t.reportQueryComprehension}</div>
              <div className="mt-1 font-mono text-sm font-bold text-violet-300 tabular-nums">
                {report.queryComprehensionLevel}%
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-6">
        {/* Section 1: 8 Cognitive Dimensions */}
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Brain className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>{t.reportCognitiveAxesTitle}</span>
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {report.metrics.map((metric) => {
              const meta = METRIC_META[metric.id];
              const label = t.reportMetricLabels[metric.id];
              const Icon = meta.Icon;

              return (
                <div
                  key={metric.id}
                  className={`flex flex-col justify-between rounded-lg border ${meta.borderClass} bg-[#080D18] p-3.5`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${meta.textClass}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-slate-100">
                          {label.title}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${meta.textClass}`}
                      >
                        {metric.score}%
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                      <div
                        className={`h-full transition-all duration-500 ${meta.barClass}`}
                        style={{ width: `${Math.max(2, metric.score)}%` }}
                      />
                    </div>

                    <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                      {label.desc}
                    </p>
                  </div>

                  <div className="mt-2.5 border-t border-slate-800/80 pt-2 font-mono text-[11px] text-slate-300 tabular-nums">
                    {metric.driverSummary}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Learned Languages & Dialogue Fluency */}
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Languages className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>{t.reportLanguagesTitle}</span>
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {report.learnedLanguages.map((langItem) => (
              <div
                key={langItem.code}
                className="rounded-lg border border-slate-800 bg-[#080D18] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {langItem.nativeName}
                  </span>
                  <span className="font-mono text-xs font-bold text-sky-300 tabular-nums">
                    {langItem.proficiency}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                  <div
                    className="h-full bg-sky-400 transition-all duration-500"
                    style={{ width: `${Math.max(2, langItem.proficiency)}%` }}
                  />
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {langItem.wordCount} words · Code: {langItem.code}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Capabilities & Domain Skills */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Capabilities */}
          <div className="lg:col-span-7">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>{t.reportCapabilitiesTitle}</span>
            </h3>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {report.capabilities.map((cap) => {
                const label = t.reportCapabilityLabels[cap.id];
                return (
                  <div
                    key={cap.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      cap.active
                        ? 'border-emerald-500/25 bg-[#080E1A]'
                        : 'border-slate-800 bg-[#070B14]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {label.title}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium shrink-0 ${
                          cap.active
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-800/70 text-slate-400'
                        }`}
                      >
                        {cap.active ? t.reportCapActive : t.reportCapStandby}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {label.desc}
                    </p>
                    <div className="mt-2 font-mono text-[11px] text-sky-300 tabular-nums">
                      {cap.metricValue}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Domain Skills */}
          <div className="lg:col-span-5">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Scale className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{t.reportSkillsTitle}</span>
            </h3>

            <div className="rounded-lg border border-slate-800 bg-[#080D18] p-4 space-y-3.5">
              {report.skills.map((skill) => (
                <div key={skill.id}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">
                      {t.reportSkillLabels[skill.id]}
                    </span>
                    <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                      {skill.score}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-500"
                      style={{ width: `${Math.max(2, skill.score)}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
                    {t.reportMatchedUnits(skill.matchedExamples, skill.avgWeight)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 4: Strengths & Limits Summary */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5">
            <div className="text-xs font-semibold text-emerald-300">
              {t.reportStrengthsLabel}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {report.strengthsSummary}
            </p>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3.5">
            <div className="text-xs font-semibold text-amber-300">
              {t.reportLimitsLabel}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {report.limitsSummary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
});
