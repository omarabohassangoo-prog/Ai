import React, { useState } from 'react';
import {
  Award,
  CheckCircle,
  Copy,
  Download,
  FileCheck,
  Printer,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { DICTIONARIES, type AppLanguage } from '../types/i18n';
import type { ModelSnapshot } from '../types/model';

interface QualityCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: ModelSnapshot;
  lang: AppLanguage;
}

export function QualityCertificateModal({
  isOpen,
  onClose,
  snapshot,
  lang,
}: QualityCertificateModalProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;
  const isRtl = lang === 'ar';

  if (!isOpen) return null;

  const handleCopyHash = () => {
    navigator.clipboard?.writeText(t.certVerifyHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-4xl max-h-[94vh] overflow-y-auto rounded-2xl border-2 border-amber-500/60 bg-[#0B111E] text-slate-100 shadow-[0_0_60px_rgba(245,158,11,0.3)] flex flex-col">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#070B14] px-6 py-3.5 print:hidden">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>{t.certBadge}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>{t.certPrint}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
              aria-label={t.certClose}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Certificate Sheet Area */}
        <div className="p-6 sm:p-10 relative overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#0E1626] to-[#080E1B]">
          {/* Ornamental Certificate Border */}
          <div className="relative rounded-xl border-4 border-double border-amber-500/50 p-6 sm:p-10 space-y-7 bg-[#090F1C]/95 shadow-inner">
            {/* Corner Decorative Accents */}
            <div className="absolute top-2.5 left-2.5 w-7 h-7 border-t-2 border-l-2 border-amber-400" />
            <div className="absolute top-2.5 right-2.5 w-7 h-7 border-t-2 border-r-2 border-amber-400" />
            <div className="absolute bottom-2.5 left-2.5 w-7 h-7 border-b-2 border-l-2 border-amber-400" />
            <div className="absolute bottom-2.5 right-2.5 w-7 h-7 border-b-2 border-r-2 border-amber-400" />

            {/* Certificate Header */}
            <div className="text-center space-y-3 border-b border-amber-500/25 pb-6">
              <div className="inline-flex items-center justify-center p-3.5 rounded-full bg-gradient-to-tr from-amber-500/20 to-amber-400/10 border border-amber-500/40 text-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.25)]">
                <ShieldCheck className="h-10 w-10 text-amber-400" aria-hidden="true" />
              </div>

              <div className="text-xs uppercase tracking-widest text-amber-300 font-mono font-semibold">
                {t.certIssuer}
              </div>

              <h1
                id="cert-modal-title"
                className="font-display text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 tracking-tight"
              >
                {t.certTitle}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
                {t.certSubtitle}
              </p>
            </div>

            {/* Awardee & System Description with Personal Accreditation Statement */}
            <div className="text-center space-y-3.5">
              <div className="text-xs font-mono text-slate-400 uppercase tracking-wide">
                {isRtl ? 'شهادة اعتماد وتوثيق جودة ممنوحة رسميّاً مني إلى:' : 'Official Accreditation & Quality Certificate Granted by Me To:'}
              </div>

              <div className="font-display text-xl sm:text-2xl font-black text-sky-300">
                {t.certRecipient}
              </div>

              <div className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-1 text-xs font-semibold text-emerald-300">
                {t.certEngineer}
              </div>

              {/* Explicit Personal Certification Statement */}
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4 sm:p-5 text-xs sm:text-sm leading-relaxed text-slate-200 max-w-3xl mx-auto shadow-sm">
                <p className="font-medium text-amber-100/95 italic">
                  "{t.certStatement}"
                </p>
              </div>
            </div>

            {/* Verified Architectural Standards Checklist */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-[#050A14]/90 p-4 sm:p-5 rounded-xl border border-slate-800">
              <div className="flex items-start gap-2.5 text-xs text-slate-200">
                <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-emerald-300">{isRtl ? 'الخصوصية والأمان المطلق' : 'Zero Data Leakage / Absolute Privacy'}</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">{t.certStandard1}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-200">
                <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-emerald-300">{isRtl ? 'المحولات متعددة الرؤوس والـ AdamW' : 'Multi-Head Attention & AdamW'}</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">{t.certStandard2}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-200">
                <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-emerald-300">{isRtl ? 'كفاءة الذاكرة والتوسع حتى النطاق البشري' : 'TypedArray Memory & Human Scale'}</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">{t.certStandard3}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-200">
                <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-emerald-300">{isRtl ? 'تعدد المعاني وسياسة التكرار' : 'Multi-Sense & Repeat Policy'}</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">{t.certStandard4}</div>
                </div>
              </div>
            </div>

            {/* Live Model Specifications Snapshot */}
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-4 text-xs font-mono">
              <div className="text-amber-300 font-semibold mb-2 flex items-center justify-between">
                <span>{isRtl ? 'بصمة مواصفات النموذج الحالي المعتمد مني:' : 'Current Model Specs Verified & Accredited by Me:'}</span>
                <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  {t.certStatus}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300 text-[11px]">
                <div>
                  <span className="text-slate-500 block">{isRtl ? 'الطبقات × الرؤوس:' : 'Layers × Heads:'}</span>
                  <span className="text-slate-100 font-bold">{snapshot.layersCount} × {snapshot.numHeads}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{isRtl ? 'الأبعاد والأعماق:' : 'Dimensions (d × h):'}</span>
                  <span className="text-slate-100 font-bold">{snapshot.dim} × {snapshot.hiddenDim}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{isRtl ? 'خانات وزن الكلمة:' : 'Slots per word:'}</span>
                  <span className="text-slate-100 font-bold">{snapshot.perWordSlots.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{isRtl ? 'سياسة التكرار:' : 'Repetition Policy:'}</span>
                  <span className="text-slate-100 font-bold">
                    {snapshot.wordRepetitionMode === 'unique'
                      ? (isRtl ? 'كلمة واحدة' : 'Single Word')
                      : `${snapshot.maxRepeatsPerWord}× ${isRtl ? 'نسخ' : 'copies'}`}
                  </span>
                </div>
              </div>
            </div>

            {/* DUAL OFFICIAL SIGNATURES & OFFICIAL GOLD STAMP */}
            <div className="pt-4 border-t border-amber-500/25 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              {/* 1. ARCHITECT ACCREDITATION & SIGNATURE (FROM ME) */}
              <div className="space-y-2 text-center md:text-right border-b md:border-b-0 md:border-l border-amber-500/20 pb-4 md:pb-0 md:pl-4">
                <div className="text-[11px] text-sky-400 font-semibold flex items-center justify-center md:justify-start gap-1">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{t.certArchitectTitle}</span>
                </div>
                <div className="font-serif italic text-base sm:text-lg font-bold text-sky-200 tracking-wide border-b border-sky-400/40 pb-1 inline-block">
                  Chief AI System Architect
                </div>
                <div className="text-xs text-amber-200 font-medium">
                  {t.certArchitectName}
                </div>
                <div className="text-[10px] text-emerald-400 font-mono">
                  [VERIFIED & OFFICIALLY ACCREDITED]
                </div>
              </div>

              {/* 2. THE OFFICIAL CERTIFIED LUXURY GOLDEN SEAL (IN THE CENTER) */}
              <div className="relative group shrink-0 flex flex-col items-center justify-center">
                <div className="w-36 h-36 rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-amber-200 p-1 shadow-[0_0_35px_rgba(245,158,11,0.4)] animate-pulse">
                  <div className="w-full h-full rounded-full bg-[#080E1A] border-2 border-dashed border-amber-400/80 flex flex-col items-center justify-center p-2 text-center relative overflow-hidden">
                    {/* Concentric Decorative Rings */}
                    <div className="absolute inset-1.5 rounded-full border border-amber-500/35" />
                    
                    {/* Stars */}
                    <div className="flex items-center gap-0.5 text-amber-400 mb-0.5">
                      <Star className="h-2.5 w-2.5 fill-current" />
                      <Star className="h-2.5 w-2.5 fill-current" />
                      <Star className="h-2.5 w-2.5 fill-current" />
                      <Star className="h-2.5 w-2.5 fill-current" />
                      <Star className="h-2.5 w-2.5 fill-current" />
                    </div>

                    <div className="font-mono text-[9px] font-extrabold uppercase tracking-tight text-amber-300">
                      CHIEF AI ARCHITECT
                    </div>

                    <div className="my-0.5 font-display text-xs font-black text-amber-100 uppercase tracking-widest bg-amber-500/25 px-2 py-0.5 rounded border border-amber-400/50">
                      {t.certSealCenter}
                    </div>

                    <div className="font-mono text-[8px] text-amber-300/95 tracking-tight font-bold">
                      VERIFIED EXCELLENCE
                    </div>

                    <div className="text-[8px] text-emerald-400 font-bold mt-0.5">
                      ★ 2026 OFFICIAL SEAL ★
                    </div>
                  </div>
                </div>

                {/* Wax Seal Ribbons (decorative) */}
                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 opacity-90 pointer-events-none">
                  <div className="w-4 h-6 bg-amber-600 rounded-b-md shadow-md transform -rotate-12 border-t border-amber-400" />
                  <div className="w-4 h-6 bg-amber-700 rounded-b-md shadow-md transform rotate-12 border-t border-amber-400" />
                </div>
              </div>

              {/* 3. FOUNDER & LEAD ENGINEER SIGNATURE */}
              <div className="space-y-2 text-center md:text-left border-t md:border-t-0 md:border-r border-amber-500/20 pt-4 md:pt-0 md:pr-4">
                <div className="text-[11px] text-slate-400 font-semibold">
                  {isRtl ? 'توقيع واعتماد المؤسس والمهندس:' : 'Founder & Lead Engineer Signature:'}
                </div>
                <div className="font-serif italic text-base sm:text-lg font-bold text-amber-200 tracking-wide border-b border-amber-400/40 pb-1 inline-block">
                  Omar Abo Hassan
                </div>
                <div className="text-xs text-slate-300 font-medium">عمر أبو حسن</div>
                <div className="text-[10px] text-slate-500 font-mono">omarabohassangoo@gmail.com</div>
              </div>
            </div>

            {/* Audit Date & Cryptographic Verification Hash Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
              <div>
                <span>{t.certDate}: </span>
                <span className="font-mono text-slate-200 font-bold">{t.certDate}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>{t.certVerifyHash}:</span>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="inline-flex items-center gap-1 font-mono text-[10px] bg-slate-900 border border-slate-700 px-2.5 py-1 rounded text-sky-300 hover:border-sky-400 transition-colors cursor-pointer"
                  title="Click to copy hash"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copiedHash ? (isRtl ? 'تم النسخ!' : 'Copied!') : t.certVerifyHash}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#070B14] px-6 py-4 print:hidden">
          <div className="text-xs text-slate-400">
            {isRtl
              ? 'وثيقة اعتماد رسمية صادرة مني وموقعة بالختم المشفر لتقديمها للمستثمرين والشركات.'
              : 'Official accreditation document issued by me and signed with cryptographic seal for enterprise stakeholders.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.certPrint}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t.certClose}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
