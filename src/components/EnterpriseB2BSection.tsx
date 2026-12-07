import { memo } from 'react';
import {
  Building2,
  Mail,
  Globe,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Award,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { ModelSnapshot } from '../types/model';

interface EnterpriseB2BSectionProps {
  snapshot: ModelSnapshot;
  lang: AppLanguage;
  onOpenCertificate?: () => void;
}

export const EnterpriseB2BSection = memo(function EnterpriseB2BSection({
  snapshot,
  lang,
  onOpenCertificate,
}: EnterpriseB2BSectionProps) {
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  return (
    <section
      id="enterprise-b2b"
      aria-label="Super AI Enterprise Platform"
      className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-[#0E1626] via-[#111A2C] to-[#0B111E] p-6 sm:p-8 space-y-6"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5 ${
          isRtl ? 'text-right' : 'text-left'
        }`}
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/35 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.enterpriseBanner}</span>
          </div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-100 sm:text-2xl mt-2">
            {t.enterpriseTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-300 max-w-3xl leading-relaxed">
            {t.enterpriseDesc}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
          {/* Interactive Official Quality Seal Widget */}
          {onOpenCertificate && (
            <button
              type="button"
              onClick={onOpenCertificate}
              className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-[#0E1626] to-amber-500/10 p-3 text-right hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.2)] transition-all cursor-pointer group"
              title={t.certBadge}
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-amber-200 p-0.5 shadow-md shrink-0 group-hover:scale-105 transition-transform">
                <div className="w-full h-full rounded-full bg-[#080E1A] flex flex-col items-center justify-center p-1 text-center">
                  <Star className="h-2 w-2 text-amber-400 fill-current" />
                  <div className="text-[7px] font-black text-amber-200 uppercase leading-none mt-0.5">
                    100%
                  </div>
                  <div className="text-[6px] text-amber-300 font-mono leading-none">
                    SEAL
                  </div>
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                  <span>{t.certBadge}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {isRtl ? 'اعتماد رسمي صادر مني مع الختم الذهبي (انقر للعرض)' : 'Official accreditation issued by me with golden seal (click to view)'}
                </div>
              </div>
            </button>
          )}

          <div className="flex flex-col gap-2 rounded-lg border border-slate-700/80 bg-[#070B14] p-4 text-xs font-mono shrink-0">
            <div className="text-slate-400 font-semibold mb-1">
              {t.contactFounder}
            </div>
            <div className="flex items-center gap-2 text-sky-300">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <a
                href="mailto:omarabohassangoo@gmail.com"
                className="hover:underline"
              >
                omarabohassangoo@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-2 text-emerald-300">
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.contactConsulting}</span>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch ${
          isRtl ? 'text-right' : 'text-left'
        }`}
      >
        {/* About the Engineer & Founder */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#070B14] p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>{t.engineerTitle}</span>
              </div>
              <span className="text-[10px] text-amber-300/90 font-mono bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                {t.certStatus}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-100">
              {t.engineerName}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {t.engineerBio}
            </p>
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-2 text-xs text-slate-400">
            <div className="flex items-center gap-2 text-slate-300">
              <CheckCircle2
                className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span>
                {lang === 'ar'
                  ? 'خبرة واسعة في خوارزميات التعلم العميق وAdamW'
                  : 'Expertise in PyTorch/TypeScript Transformer & AdamW'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <CheckCircle2
                className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span>
                {lang === 'ar'
                  ? 'تصميم بنى ذات خصوصية كاملة للمؤسسات الكبرى'
                  : 'Secure private architecture for enterprise clients'}
              </span>
            </div>
            {onOpenCertificate && (
              <button
                type="button"
                onClick={onOpenCertificate}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
              >
                <Award className="h-4 w-4 text-amber-400" />
                <span>{t.certViewButton}</span>
              </button>
            )}
          </div>
        </div>

        {/* Enterprise Value Proposition for Market & Companies */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#070B14] p-5 space-y-4">
          <div className="text-xs font-semibold text-sky-400">
            {t.whyChooseUs}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3">
              <div className="font-semibold text-slate-200 text-xs">
                {t.privacyTitle}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                {t.privacyDesc}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3">
              <div className="font-semibold text-slate-200 text-xs">
                {t.efficiencyTitle}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                {t.efficiencyDesc}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3">
              <div className="font-semibold text-slate-200 text-xs">
                {t.multiSenseTitle}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                {t.multiSenseDesc}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0E1626] p-3">
              <div className="font-semibold text-slate-200 text-xs">
                {t.blueprintTitle}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                {t.blueprintDesc}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-slate-400">
              {lang === 'ar'
                ? 'لشراكات الأعمال وتوظيف الذكاء الاصطناعي الفائق في شركتك:'
                : 'For business partnerships and AI integration:'}
            </span>
            <div className="flex items-center gap-2">
              {onOpenCertificate && (
                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:border-amber-400 transition-colors cursor-pointer"
                >
                  <Award className="h-3.5 w-3.5 text-amber-400" />
                  <span>{t.certViewButton}</span>
                </button>
              )}
              <a
                href="mailto:omarabohassangoo@gmail.com"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
              >
                <span>{t.contactButton}</span>
                <ArrowRight
                  className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
